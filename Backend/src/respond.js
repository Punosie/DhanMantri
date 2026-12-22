const { promisify } = require('node:util');
const zlib = require('node:zlib');
const { CACHE_MAX_AGE } = require('../config');

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

const CACHE_CONTROL = `public, max-age=${CACHE_MAX_AGE}, stale-while-revalidate=86400`;

const ENCODERS = {
    br: (text) => brotli(text, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }),
    gzip: (text) => gzip(text, { level: 8 }),
    identity: async (text) => Buffer.from(text),
};

/** True when the client already has this data version, in which case a 304 has been sent. */
const notModified = (req, res, version) => {
    res.set({ 'Cache-Control': CACHE_CONTROL, ETag: `W/"${version}"` });
    if (!req.fresh) return false;
    res.status(304).end();
    return true;
};

/** Sends JSON that stays the same for a whole data version: encoded once, then reused. */
const sendVersioned = async (req, res, snapshot, name, build) => {
    if (notModified(req, res, snapshot.version)) return;
    const encoding = req.acceptsEncodings('br', 'gzip', 'identity') || 'identity';
    const key = `${encoding}:${name}`;
    let body = snapshot.bodies.get(key);
    if (!body) {
        body = Promise.resolve(build()).then((data) => ENCODERS[encoding](JSON.stringify(data)));
        snapshot.bodies.set(key, body);
        body.catch(() => snapshot.bodies.delete(key));
    }
    const buffer = await body;
    res.vary('Accept-Encoding');
    if (encoding !== 'identity') res.set('Content-Encoding', encoding);
    res.type('json').send(buffer);
};

module.exports = { sendVersioned, notModified };
