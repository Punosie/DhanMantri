const TTL_MS = 10 * 60 * 1000;
const MAX_ARTICLES = 24;

const isHttp = (url) => /^https?:\/\//.test(url ?? '');

const toArticle = ({ id, headline, summary, source, url, image, datetime }) => ({
    id,
    headline,
    summary,
    source,
    url,
    image: isHttp(image) ? image : null,
    publishedAt: new Date(datetime * 1000).toISOString(),
});

/** General market news from Finnhub, shared by all visitors so the key stays on the server. */
const createNews = ({ apiKey, logger, fetch = globalThis.fetch, now = Date.now }) => {
    let cached = { at: -Infinity, articles: [] };
    let pending = null;

    const load = async () => {
        const res = await fetch('https://finnhub.io/api/v1/news?category=general', {
            headers: { 'X-Finnhub-Token': apiKey },
            signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Error(`Finnhub responded ${res.status}`);
        const articles = (await res.json()).filter((a) => a.headline && isHttp(a.url)).slice(0, MAX_ARTICLES).map(toArticle);
        cached = { at: now(), articles };
    };

    return async (req, res) => {
        if (apiKey && now() - cached.at > TTL_MS) {
            pending ??= load()
                // Old headlines beat none; wait a minute before asking again
                .catch((err) => { logger.warn({ err }, 'Could not refresh news'); cached.at = now() - TTL_MS + 60_000; })
                .finally(() => { pending = null; });
            await pending;
        }
        res.set('Cache-Control', 'public, max-age=300');
        res.json({ enabled: Boolean(apiKey), articles: cached.articles });
    };
};

module.exports = { createNews };
