const express = require('express');
const { createRemoteJWKSet, jwtVerify } = require('jose');

const GOOGLE_KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MAX_WATCHLIST = 100;
const MAX_TRADES = 500;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Returns the Firebase user id of a valid ID token, otherwise throws. */
const createTokenVerifier = (projectId, keys = createRemoteJWKSet(new URL(GOOGLE_KEYS))) => async (token) => {
    const { payload } = await jwtVerify(token, keys, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'exp', 'iat'],
    });
    if (!payload.sub) throw new Error('Token has no user');
    return payload.sub;
};

const positive = (value, max) => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max;

/** A clean copy with only known fields, or null when anything is invalid. */
const parseUserData = (body, isSymbol) => {
    const { watchlist, trades, rev } = body ?? {};
    if (!Array.isArray(watchlist) || watchlist.length > MAX_WATCHLIST || !watchlist.every(isSymbol)) return null;
    if (!Array.isArray(trades) || trades.length > MAX_TRADES) return null;
    if (!Number.isInteger(rev) || rev < 0) return null;
    const validTrade = (t) => t && typeof t.id === 'string' && t.id.length > 0 && t.id.length <= 40
        && isSymbol(t.symbol) && DAY.test(t.date) && positive(t.quantity, 1e9) && positive(t.price, 1e9);
    if (!trades.every(validTrade)) return null;
    return {
        rev,
        watchlist: [...new Set(watchlist)],
        trades: trades.map(({ id, symbol, date, quantity, price }) => ({ id, symbol, date, quantity, price })),
    };
};

const users = ({ collection, market, verifyToken }) => {
    const router = express.Router();

    router.use((req, res, next) => {
        res.set('Cache-Control', 'no-store');
        if (!verifyToken) return res.status(503).json({ message: 'Sign-in is not configured' });
        next();
    });

    router.use(async (req, res, next) => {
        const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
        try {
            if (!token) throw new Error('No token');
            req.uid = await verifyToken(token);
        } catch (err) {
            req.log?.info({ reason: err.message }, 'Rejected sign-in token');
            return res.status(401).json({ message: 'Please sign in again' });
        }
        next();
    });

    const read = async (uid) => {
        const doc = await collection('users').findOne({ _id: uid });
        return { rev: doc?.rev ?? 0, watchlist: doc?.watchlist ?? [], trades: doc?.trades ?? [] };
    };

    router.get('/', async (req, res) => res.json(await read(req.uid)));

    // `rev` is the revision the client last saw. When another device saved in between,
    // the client gets that data back (409), merges it and tries again.
    router.put('/', async (req, res) => {
        const { stocks } = market.snapshot();
        const data = parseUserData(req.body, (symbol) => stocks.has(symbol));
        if (!data) return res.status(400).json({ message: 'Invalid watchlist or portfolio' });
        const { rev, watchlist, trades } = data;
        const next = { rev: rev + 1, watchlist, trades, updatedAt: new Date() };
        try {
            const result = await collection('users').updateOne(
                { _id: req.uid, rev },
                { $set: next },
                // Only a first save may create the document; a race then fails on the unique _id
                { upsert: rev === 0 },
            );
            if (result.matchedCount || result.upsertedCount) return res.json({ rev: next.rev, watchlist, trades });
        } catch (err) {
            if (err.code !== 11000) throw err;
        }
        res.status(409).json(await read(req.uid));
    });

    router.delete('/', async (req, res) => {
        await collection('users').deleteOne({ _id: req.uid });
        res.status(204).end();
    });

    return router;
};

module.exports = { users, createTokenVerifier, parseUserData };
