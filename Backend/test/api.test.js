process.env.LOG_LEVEL = 'silent';
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { generateKeyPair, SignJWT } = require('jose');
const { createApp } = require('../app');
const { createMarket } = require('../src/market');
const { createNews } = require('../src/news');
const { createTokenVerifier } = require('../src/users');

const PROJECT = 'test-project';
const stock = (symbol, changePct, extra = {}) => ({ _id: symbol, name: symbol, inNifty50: true, rows: 3, quote: { changePct }, ...extra });
const candles = (symbol) => ({ _id: symbol, t: ['2024-01-01', '2024-01-02', '2024-01-03'], o: [1, 2, 3], h: [2, 3, 4], l: [1, 1, 2], c: [2, 3, 4], a: [2, 3, 4], v: [10, 20, 30] });

// Just enough of a MongoDB collection for these routes
const fakeCollection = (docs) => ({
    docs,
    queries: 0,
    async findOne({ _id }) { this.queries += 1; return structuredClone(docs.get(_id) ?? null); },
    find: () => ({ toArray: async () => structuredClone([...docs.values()]) }),
    async updateOne({ _id, rev }, { $set }, { upsert }) {
        const doc = docs.get(_id);
        if (doc?.rev === rev) { docs.set(_id, { ...doc, ...$set }); return { matchedCount: 1, upsertedCount: 0 }; }
        if (!upsert) return { matchedCount: 0, upsertedCount: 0 };
        if (doc) throw Object.assign(new Error('duplicate'), { code: 11000 });
        docs.set(_id, { _id, ...$set });
        return { matchedCount: 0, upsertedCount: 1 };
    },
    async deleteOne({ _id }) { docs.delete(_id); },
});

let db; let market; let server; let base; let sign; let newsCalls;

before(async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    sign = (uid, { audience = PROJECT, expires = '1h', key = privateKey } = {}) => new SignJWT({}).setProtectedHeader({ alg: 'RS256' })
        .setSubject(uid).setIssuedAt().setIssuer(`https://securetoken.google.com/${audience}`).setAudience(audience).setExpirationTime(expires).sign(key);
    const collection = (name) => db[name];
    market = createMarket({ collection, warm: false });
    const news = createNews({
        apiKey: 'k', logger: { warn() {} },
        fetch: async () => {
            newsCalls += 1;
            return { ok: true, json: async () => [{ id: 1, headline: 'Hi', url: 'https://x.test', image: '', datetime: 0 }, { id: 2, headline: 'Bad', url: 'javascript:alert(1)', datetime: 0 }] };
        },
    });
    server = createApp({ market, news, collection, ping: async () => true, verifyToken: createTokenVerifier(PROJECT, async () => publicKey) }).listen(0);
    await new Promise((resolve) => { server.once('listening', resolve); });
    base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

beforeEach(async () => {
    newsCalls = 0;
    db = {
        meta: fakeCollection(new Map([['market', { _id: 'market', version: `v${Math.random()}`, lastDate: '2024-01-03' }]])),
        stocks: fakeCollection(new Map([stock('M&M.NS', 1), stock('TCS.NS', -1), stock('AAPL', 5, { inNifty50: false })].map((s) => [s._id, s]))),
        candles: fakeCollection(new Map(['M&M.NS', 'TCS.NS'].map((s) => [s, candles(s)]))),
        users: fakeCollection(new Map()),
    };
    await market.refresh();
});

const get = (path, headers) => fetch(base + path, { headers });
// fetch() forces a full response when If-None-Match is set by hand, browsers do not
const revalidate = (path, etag) => new Promise((resolve, reject) => {
    http.get(base + path, { headers: { 'If-None-Match': etag } }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject);
});
const me = async (method, uid, body, token) => fetch(`${base}/api/v1/me`, {
    method,
    headers: { Authorization: `Bearer ${token ?? await sign(uid)}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
});

test('market lists every stock and counts only index members', async () => {
    const res = await get('/api/v1/market');
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(body.breadth, { advances: 1, declines: 1, unchanged: 0 });
    assert.equal(body.stocks.length, 3);
    assert.equal(body.stocks[0].symbol, 'M&M.NS');
});

test('repeat visits get 304 until new data is loaded', async () => {
    const etag = (await get('/api/v1/market')).headers.get('etag');
    assert.equal(await revalidate('/api/v1/market', etag), 304);
    db.meta.docs.get('market').version = 'newer';
    await market.refresh();
    assert.equal(await revalidate('/api/v1/market', etag), 200);
});

test('candles come compressed, and concurrent requests share one query', async () => {
    const all = await Promise.all(['br', 'gzip', 'identity'].map((e) => get('/api/v1/stocks/M%26M.NS/candles', { 'Accept-Encoding': e })));
    assert.deepEqual(all.map((r) => r.headers.get('content-encoding')), ['br', 'gzip', null]);
    for (const res of all) assert.deepEqual((await res.json()).c, [2, 3, 4]);
    assert.equal(db.candles.queries, 1);
});

test('candles can be limited to a date range', async () => {
    const range = async (q) => (await (await get(`/api/v1/stocks/TCS.NS/candles?${q}`)).json()).t;
    assert.deepEqual(await range('from=2024-01-02'), ['2024-01-02', '2024-01-03']);
    assert.deepEqual(await range('from=2024-01-02&to=2024-01-02'), ['2024-01-02']);
    assert.deepEqual(await range('from=2030-01-01'), []);
    for (const q of ['from=nope', 'from=2024-02-31', 'from=2024-02-02&to=2024-01-01', 'from=2024-01-01&from=2024-01-02']) {
        assert.equal((await get(`/api/v1/stocks/TCS.NS/candles?${q}`)).status, 400, q);
    }
});

test('unknown symbols are 404 and a missing history is not cached as a failure', async () => {
    assert.equal((await get('/api/v1/stocks/NOPE')).status, 404);
    assert.equal((await get('/api/v1/stocks/__proto__/candles')).status, 404);
    const broken = await get('/api/v1/stocks/AAPL/candles');
    assert.equal(broken.status, 500);
    assert.equal(broken.headers.get('cache-control'), 'no-store');
    db.candles.docs.set('AAPL', candles('AAPL'));
    assert.equal((await get('/api/v1/stocks/AAPL/candles')).status, 200);
});

test('the v2 endpoint keeps its response shape', async () => {
    const res = await get('/api/stocks/fetch?symbol=TCS.NS&startDate=2024-01-02&endDate=2024-01-02');
    assert.deepEqual(await res.json(), [{ Date: '2024-01-02T00:00:00.000Z', Open: 2, High: 3, Low: 1, Close: 3, Volume: 20 }]);
    assert.equal((await get('/api/stocks/fetch')).status, 400);
});

test('news is cached and drops unsafe links', async () => {
    await get('/api/v1/news');
    const { articles } = await (await get('/api/v1/news')).json();
    assert.ok(newsCalls <= 1);
    assert.deepEqual(articles.map((a) => a.headline), ['Hi']);
});

test('user data needs a valid token for this project', async () => {
    const other = (await generateKeyPair('RS256')).privateKey;
    assert.equal((await get('/api/v1/me')).status, 401);
    for (const token of ['junk', await sign('a', { audience: 'other' }), await sign('a', { expires: '-1h' }), await sign('a', { key: other })]) {
        assert.equal((await me('GET', 'a', undefined, token)).status, 401);
    }
});

test('each user only sees and deletes their own data', async () => {
    const trade = { id: 't1', symbol: 'TCS.NS', date: '2024-01-02', quantity: 2, price: 10 };
    const saved = await me('PUT', 'alice', { rev: 0, watchlist: ['TCS.NS', 'TCS.NS'], trades: [{ ...trade, extra: 'x' }] });
    assert.deepEqual(await saved.json(), { rev: 1, watchlist: ['TCS.NS'], trades: [trade] });
    assert.deepEqual(await (await me('GET', 'bob')).json(), { rev: 0, watchlist: [], trades: [] });
    assert.equal((await me('DELETE', 'bob')).status, 204);
    assert.equal((await (await me('GET', 'alice')).json()).rev, 1);
    await me('DELETE', 'alice');
    assert.equal(db.users.docs.size, 0);
});

test('a save based on old data gets the newer data back', async () => {
    await me('PUT', 'a', { rev: 0, watchlist: ['TCS.NS'], trades: [] });
    for (const rev of [0, 7]) {
        const res = await me('PUT', 'a', { rev, watchlist: [], trades: [] });
        assert.equal(res.status, 409);
        assert.deepEqual((await res.json()).watchlist, ['TCS.NS']);
    }
});

test('invalid user data is rejected', async () => {
    const good = { id: 'x', symbol: 'TCS.NS', date: '2024-01-01', quantity: 1, price: 1 };
    const bad = [{}, { rev: 0, watchlist: ['NOPE'], trades: [] }, { rev: 0, watchlist: [{ $ne: 1 }], trades: [] }, { rev: -1, watchlist: [], trades: [] },
        ...[{ quantity: -1 }, { price: '1' }, { date: 'x' }, { id: '' }].map((t) => ({ rev: 0, watchlist: [], trades: [{ ...good, ...t }] }))];
    for (const body of bad) assert.equal((await me('PUT', 'a', body)).status, 400, JSON.stringify(body));
});

test('health and CORS', async () => {
    assert.equal((await get('/health')).status, 200);
    const allowed = await get('/api/v1/market', { Origin: 'https://dhanmantri-app.vercel.app' });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://dhanmantri-app.vercel.app');
    assert.equal((await get('/api/v1/market', { Origin: 'https://evil.test' })).headers.get('access-control-allow-origin'), null);
});
