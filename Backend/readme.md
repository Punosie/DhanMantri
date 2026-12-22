# DhanMantri API

Express 5 API for market data and signed-in users' watchlists. Runs on Node.js 24.

```bash
npm install
cp .env.example .env   # set MONGO_URL
npm run dev            # restarts on changes, http://localhost:5000
npm test
```

## How it stays fast

Market data changes once a day, so it is served from memory. Summaries load at startup, price histories on first use and in the background. Responses are compressed once per data version and reused. The API checks `meta.version` every five minutes and swaps everything at once when new data arrives. That version is also the ETag, so repeat visits get an empty `304`.

## Endpoints

| Endpoint | Returns |
| --- | --- |
| `GET /api/v1/market` | Every stock with its quote, returns, sparkline and company figures, plus NIFTY 50 breadth |
| `GET /api/v1/stocks/:symbol` | One stock |
| `GET /api/v1/stocks/:symbol/candles?from=&to=` | Daily history as column arrays: `t o h l c a v`. Dates are optional `YYYY-MM-DD` |
| `GET /api/v1/news` | Cached market headlines, `{ enabled: false }` without a Finnhub key |
| `GET /api/v1/me` | The signed-in user's `{ rev, watchlist, trades }` |
| `PUT /api/v1/me` | Saves it. `rev` is the revision last seen; `409` returns newer data from another device |
| `DELETE /api/v1/me` | Deletes the user's data |
| `GET /health` | `200` when MongoDB is up and data is loaded, otherwise `503` |

Symbols are Yahoo Finance tickers and must be URL-encoded: `TCS.NS`, `M%26M.NS`, `%5ENSEI`. `a` is the close adjusted for dividends, for return calculations.

`/me` needs `Authorization: Bearer <Firebase ID token>`. Tokens are verified against Google's public keys, so no service account is required.

Errors are JSON: `{ "message": "…" }`.

## Structure

- `app.js`: middleware and routes, `index.js`: wiring and lifecycle
- `src/market.js`: in-memory data, `src/respond.js`: encoded, versioned responses
- `src/stocks.js`, `src/news.js`, `src/users.js`: routes
- `db/db.js`: MongoDB client, `logger.js`: request and MongoDB logging

## Logging

Every request and MongoDB command is logged with its duration. The `X-Request-Id` response header ties them together. Logs are JSON lines on Render and readable text in a terminal.
