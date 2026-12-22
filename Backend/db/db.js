const { MongoClient } = require('mongodb');
const { MONGO_URL, MONGO_DB, LOG_DB_COMMANDS } = require('../config');
const { logger, requestContext } = require('../logger');

let client;
let ready = false;

// Logs every outgoing MongoDB command with its latency and the request that caused it
const logCommands = (mongo) => {
    const log = logger.child({ component: 'mongodb' });
    const reqId = () => requestContext.getStore()?.id;
    mongo.on('commandSucceeded', (e) => {
        const level = e.commandName === 'ping' ? 'debug' : 'info';
        log[level]({ reqId: reqId(), command: e.commandName, ms: e.duration }, `mongo ${e.commandName} ok ${Math.round(e.duration)}ms`);
    });
    mongo.on('commandFailed', (e) => {
        log.error({ reqId: reqId(), command: e.commandName, ms: e.duration, err: e.failure }, `mongo ${e.commandName} failed`);
    });
};

const connect = async () => {
    if (!MONGO_URL) throw new Error('MONGO_URL is not configured');
    const mongo = new MongoClient(MONGO_URL, {
        monitorCommands: LOG_DB_COMMANDS,
        serverSelectionTimeoutMS: 15000,
        maxPoolSize: 10,
    });
    if (LOG_DB_COMMANDS) logCommands(mongo);
    try {
        await mongo.connect();
        await mongo.db(MONGO_DB).command({ ping: 1 });
    } catch (err) {
        await mongo.close().catch(() => {});
        throw err;
    }
    client = mongo;
    ready = true;
    logger.info({ db: MONGO_DB }, 'Connected to the database');
};

// Keeps retrying with backoff so the API comes up (and reports 503) while MongoDB is unreachable
const connectWithRetry = async (onReady, attempt = 1) => {
    try {
        await connect();
    } catch (err) {
        const delay = Math.min(60, 5 * attempt);
        logger.error({ err, attempt }, `Database connection failed, retrying in ${delay}s`);
        setTimeout(() => connectWithRetry(onReady, attempt + 1), delay * 1000).unref();
        return;
    }
    onReady();
};

const unavailable = () => Object.assign(
    new Error('Data is still loading, please try again shortly'),
    { status: 503, expose: true },
);

const collection = (name) => {
    if (!ready) throw unavailable();
    return client.db(MONGO_DB).collection(name);
};

const ping = async () => {
    if (!ready) return false;
    try {
        await client.db(MONGO_DB).command({ ping: 1 }, { timeoutMS: 2000 });
        return true;
    } catch {
        return false;
    }
};

const close = () => client?.close();

module.exports = { connectWithRetry, collection, unavailable, ping, close };
