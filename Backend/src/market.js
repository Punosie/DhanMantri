const { unavailable } = require('../db/db');
const { logger } = require('../logger');

const PRICE_COLUMNS = ['t', 'o', 'h', 'l', 'c', 'a', 'v'];

const toStock = ({ _id, rows, ...stock }) => ({ symbol: _id, ...stock });

const summary = (meta, stocks) => {
    const members = stocks.filter((s) => s.inNifty50);
    const count = (test) => members.filter((s) => test(s.quote.changePct)).length;
    return {
        version: meta.version,
        updatedAt: meta.updatedAt,
        lastDate: meta.lastDate,
        breadth: {
            advances: count((pct) => pct > 0),
            declines: count((pct) => pct < 0),
            unchanged: count((pct) => pct === 0),
        },
        stocks,
    };
};

/**
 * Market data held in memory. It changes once a day, so requests never wait for MongoDB:
 * summaries load at startup, each history on first use (and in the background), and
 * everything is swapped at once when the DataFetcher publishes a new version.
 */
const createMarket = ({ collection, refreshSeconds = 300, warm = true }) => {
    let current = null;
    let timer = null;

    const loadHistory = async (snapshot, symbol) => {
        const doc = await collection('candles').findOne({ _id: symbol });
        if (!doc) throw new Error(`No candles stored for ${symbol}`);
        return { symbol, ...Object.fromEntries(PRICE_COLUMNS.map((key) => [key, doc[key]])) };
    };

    // Concurrent requests for the same symbol share one query; a failure is not remembered
    const historyFrom = (snapshot, symbol) => {
        let pending = snapshot.histories.get(symbol);
        if (!pending) {
            pending = loadHistory(snapshot, symbol);
            snapshot.histories.set(symbol, pending);
            pending.catch(() => snapshot.histories.delete(symbol));
        }
        return pending;
    };

    const warmUp = async (snapshot) => {
        for (const symbol of snapshot.stocks.keys()) {
            if (snapshot !== current) return;
            await historyFrom(snapshot, symbol).catch((err) => logger.warn({ err, symbol }, 'Could not preload history'));
        }
        logger.info({ version: snapshot.version }, 'All histories are in memory');
    };

    const refresh = async () => {
        const meta = await collection('meta').findOne({ _id: 'market' });
        if (!meta || meta.version === current?.version) return false;
        const stocks = (await collection('stocks').find().toArray()).map(toStock);
        const snapshot = {
            version: meta.version,
            stocks: new Map(stocks.map((s) => [s.symbol, s])),
            summary: summary(meta, stocks),
            histories: new Map(),
            // Encoded responses, see respond.js
            bodies: new Map(),
        };
        current = snapshot;
        logger.info({ version: meta.version, stocks: stocks.length }, 'Market data loaded');
        if (warm) warmUp(snapshot);
        return true;
    };

    const start = () => {
        const tick = () => refresh()
            .catch((err) => logger.error({ err }, 'Could not refresh market data'))
            // Retry soon until the first load succeeds
            .finally(() => { timer = setTimeout(tick, (current ? refreshSeconds : 10) * 1000); timer.unref(); });
        return tick();
    };

    const snapshot = () => {
        if (!current) throw unavailable();
        return current;
    };

    return {
        start,
        refresh,
        stop: () => clearTimeout(timer),
        snapshot,
        history: (snap, symbol) => historyFrom(snap, symbol),
        isLoaded: () => Boolean(current),
    };
};

module.exports = { createMarket };
