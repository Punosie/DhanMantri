const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');
const config = require('./config');
const { httpLogger, withRequestContext } = require('./logger');
const stocks = require('./src/stocks');
const { users } = require('./src/users');

// Requests without an Origin (curl, server-to-server, health checks) are not CORS requests
const corsOrigin = (origin, callback) => callback(null, !origin
    || config.CORS_ORIGINS.includes(origin)
    || config.CORS_ORIGIN_REGEX.test(origin));

const createApp = ({ market, news, collection, ping, verifyToken }) => {
    const app = express();

    // Render terminates TLS in front of the app
    app.set('trust proxy', 1);
    // Versioned responses set their own ETag
    app.set('etag', false);

    app.use(httpLogger);
    app.use(withRequestContext);
    app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
    app.use(cors({
        origin: corsOrigin,
        methods: ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-Id'],
        exposedHeaders: ['X-Request-Id'],
        maxAge: 86400,
    }));
    app.use(compression());

    app.get('/', (req, res) => {
        res.json({ name: 'DhanMantri API', docs: 'https://github.com/Punosie/DhanMantri/tree/main/Backend' });
    });

    app.get('/health', async (req, res) => {
        const dbUp = await ping();
        const ok = dbUp && market.isLoaded();
        res.status(ok ? 200 : 503).json({
            status: ok ? 'ok' : 'degraded',
            db: dbUp ? 'up' : 'down',
            data: market.isLoaded() ? market.snapshot().version : null,
            uptime: Math.round(process.uptime()),
        });
    });

    app.use('/api', rateLimit({
        windowMs: 60 * 1000,
        limit: config.RATE_LIMIT_PER_MINUTE,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { message: 'Too many requests, please slow down' },
    }));
    app.get('/api/stocks/fetch', stocks.legacy(market));
    app.get('/api/v1/news', news);
    app.use('/api/v1/me', express.json({ limit: '100kb' }), users({ collection, market, verifyToken }));
    app.use('/api/v1', stocks.v1(market));

    app.use((req, res) => {
        res.status(404).json({ message: 'Not found' });
    });

    // Express 5 forwards rejected promises from async handlers here
    app.use((err, req, res, next) => {
        const status = err.status || 500;
        req.log[status >= 500 && status !== 503 ? 'error' : 'warn']({ err }, status === 500 ? 'Unhandled error' : err.message);
        if (res.headersSent) return next(err);
        res.removeHeader('ETag');
        res.set('Cache-Control', 'no-store');
        res.status(status).json({ message: err.expose ? err.message : 'Internal server error' });
    });

    return app;
};

module.exports = { createApp };
