const express = require('express');
const { sendVersioned, notModified } = require('./respond');

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isDay = (value) => typeof value === 'string' && DAY.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

/** Validated date bounds, or an error message. Missing bounds are open. */
const parseRange = (from, to) => {
    if ((from !== undefined && !isDay(from)) || (to !== undefined && !isDay(to))) {
        return { error: 'Dates must be in YYYY-MM-DD format' };
    }
    if (from && to && from > to) return { error: 'Start date cannot be after end date' };
    return { from: from ?? '', to: to ?? '9999' };
};

const slice = (history, { from, to }) => {
    let start = history.t.findIndex((day) => day >= from);
    if (start < 0) start = history.t.length;
    let end = history.t.findIndex((day) => day > to);
    if (end < 0) end = history.t.length;
    return Object.fromEntries(Object.entries(history)
        .map(([key, value]) => [key, Array.isArray(value) ? value.slice(start, end) : value]));
};

const v1 = (market) => {
    const router = express.Router();

    router.get('/market', (req, res) => {
        const snapshot = market.snapshot();
        return sendVersioned(req, res, snapshot, 'market', () => snapshot.summary);
    });

    router.param('symbol', (req, res, next, symbol) => {
        req.snapshot = market.snapshot();
        req.stock = req.snapshot.stocks.get(symbol);
        if (!req.stock) return res.status(404).json({ message: 'Unknown stock symbol' });
        next();
    });

    router.get('/stocks/:symbol', (req, res) => (
        sendVersioned(req, res, req.snapshot, `stock:${req.stock.symbol}`, () => req.stock)
    ));

    router.get('/stocks/:symbol/candles', async (req, res) => {
        const { snapshot, stock: { symbol } } = req;
        const { from, to } = req.query;
        const history = () => market.history(snapshot, symbol);
        if (from === undefined && to === undefined) {
            return sendVersioned(req, res, snapshot, `candles:${symbol}`, history);
        }
        const range = parseRange(from, to);
        if (range.error) return res.status(400).json({ message: range.error });
        if (notModified(req, res, snapshot.version)) return;
        res.json(slice(await history(), range));
    });

    return router;
};

/** The v2 endpoint, kept so tabs opened before the v3 release keep working. */
const legacy = (market) => async (req, res) => {
    const { symbol, startDate, endDate } = req.query;
    const snapshot = market.snapshot();
    if (typeof symbol !== 'string' || !snapshot.stocks.has(symbol)) {
        return res.status(400).json({ message: 'A valid stock symbol is required' });
    }
    const range = parseRange(startDate, endDate);
    if (range.error) return res.status(400).json({ message: range.error });
    if (notModified(req, res, snapshot.version)) return;
    const { t, o, h, l, c, v } = slice(await market.history(snapshot, symbol), range);
    res.json(t.map((day, i) => ({
        Date: `${day}T00:00:00.000Z`, Open: o[i], High: h[i], Low: l[i], Close: c[i], Volume: v[i],
    })));
};

module.exports = { v1, legacy };
