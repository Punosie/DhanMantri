const config = require('./config');
const { logger } = require('./logger');
const db = require('./db/db');
const { createApp } = require('./app');
const { createMarket } = require('./src/market');
const { createNews } = require('./src/news');
const { createTokenVerifier } = require('./src/users');

const market = createMarket({ collection: db.collection, refreshSeconds: config.REFRESH_SECONDS });

const app = createApp({
    market,
    news: createNews({ apiKey: config.FINNHUB_API_KEY, logger }),
    collection: db.collection,
    ping: db.ping,
    verifyToken: config.FIREBASE_PROJECT_ID ? createTokenVerifier(config.FIREBASE_PROJECT_ID) : null,
});

// Listen first so the platform sees a healthy deploy; requests get 503 until the data is loaded
const http = app.listen(config.PORT, () => {
    logger.info(`Server is running on port ${config.PORT}`);
});
db.connectWithRetry(market.start);

const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down`);
    market.stop();
    http.close(async () => {
        await db.close();
        process.exit(0);
    });
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
