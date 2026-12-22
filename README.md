<p align="center">
  <a href="https://dhanmantri-app.vercel.app"><img src="docs/assets/hero.webp" alt="The DhanMantri home page: See the whole market at once, with the NIFTY 50 map on a laptop and a phone" width="100%"></a>
</p>

<p align="center">
  <a href="https://dhanmantri-app.vercel.app"><b>Open DhanMantri</b></a>
</p>

<p align="center">
  <a href="https://github.com/Punosie/DhanMantri/actions/workflows/ci.yml"><img src="https://github.com/Punosie/DhanMantri/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="https://github.com/Punosie/DhanMantri/actions/workflows/fetch-data.yml"><img src="https://github.com/Punosie/DhanMantri/actions/workflows/fetch-data.yml/badge.svg" alt="Daily data status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f5a81c" alt="MIT license"></a>
</p>

DhanMantri shows how India's 50 largest listed companies are doing, and what investing in them would have meant. It is free, needs no account, and shows end-of-day prices going back to 2000.

![A tour: the home page opens into the market map, the period changes, and ₹5,000 a month grows with the scroll](docs/assets/tour.webp)

## What you can do

- **Read the day in one look.** Each tile is a company: size shows its value, colour shows its change over a day, month or year.
- **Ask "what if I'd invested?"** Pick an amount, a date, and once or monthly. You get today's value and the yearly return.
- **Chart any stock** with candles, moving averages, RSI, MACD and Bollinger bands.
- **Compare up to four stocks** from the same starting day, dividends included.
- **Screen the NIFTY 50** by sector, P/E, dividend yield and return.
- **Practise** with a portfolio that uses no real money and is measured against the NIFTY 50.
- **Search with `Ctrl+K`**, and sign in with Google only if you want your list on several devices.

| | |
| --- | --- |
| ![Stock page on a laptop and a phone](docs/assets/stock.webp) | ![Four stocks compared on one chart](docs/assets/compare.webp) |
| ![Practice portfolio with sample trades](docs/assets/portfolio.webp) | ![Dark and light themes side by side](docs/assets/themes.webp) |

## How it works

```mermaid
flowchart LR
  Y[Yahoo Finance] -->|every weekday| F[DataFetcher<br>Python]
  F --> M[(MongoDB Atlas)]
  M --> A[API<br>Express on Render]
  A --> W[Web app<br>React on Vercel]
  G[Google sign-in<br>Firebase] --> W
```

- **Correct prices.** Yahoo rewrites a stock's past prices after every split and dividend, so each run reloads the full history, checks it, and only then replaces the stored copy.
- **Fast answers.** The API keeps the day's data in memory, already compressed. The browser loads a stock's history once, so changing the range or chart type makes no request.
- **No blank first visit.** Each build includes the latest prices, which show while the free API server wakes up.
- **Readable without scripts.** Every stock has its own prerendered page with structured data.

| Folder | What it is |
| --- | --- |
| [`Frontend/`](Frontend) | React 19, Vite 8, Tailwind CSS 4, ECharts 6 |
| [`Backend/`](Backend) | Node.js 24, Express 5, MongoDB driver 8 |
| [`DataFetcher/`](DataFetcher) | Python 3.14, yfinance |
| [`shared/stocks.json`](shared/stocks.json) | The one list of stocks that everything reads |

## Quick start

You need Node.js 24, Python 3.14 with [uv](https://docs.astral.sh/uv/), and Docker (or your own MongoDB).

```bash
git clone https://github.com/Punosie/DhanMantri.git && cd DhanMantri
docker run -d -p 27017:27017 --name dhanmantri-mongo mongo:7

# 1. Load prices (about 20 seconds)
cd DataFetcher
echo "MONGO_URL=mongodb://localhost:27017" > .env
uv venv --python 3.14 && uv pip install -r requirements.txt
uv run --no-project python src/main.py

# 2. Start the API on http://localhost:5000
cd ../Backend
echo "MONGO_URL=mongodb://localhost:27017" > .env
npm install && npm run dev

# 3. In another terminal, start the app on http://localhost:5173
cd Frontend
npm install && npm run dev
```

Sign-in and news stay hidden until you add their settings. Each folder's `.env.example` lists them.

## Tests

| Command | Covers |
| --- | --- |
| `npm test` in `Backend/` | API, caching, sign-in checks and data ownership |
| `npm test` in `Frontend/` | Return and indicator maths, sync, page metadata |
| `npm run test:e2e` in `Frontend/` | Every page in a real browser, on desktop and phone. Run `npx playwright install chromium` once first. |
| `python -m unittest discover -s tests` in `DataFetcher/` | Data cleaning and safety checks |

## Deployment

Merging to `main` deploys everything.

| Part | Where | Settings |
| --- | --- | --- |
| Web app | Vercel, root directory `Frontend` | `VITE_FIREBASE_API_KEY`, `VITE_AUTH_DOMAIN`, `VITE_PROJECT_ID`, `VITE_APP_ID` |
| API | Render, from [`render.yaml`](render.yaml) | `MONGO_URL`; optional `FINNHUB_API_KEY` for news |
| Data | GitHub Actions, weekdays at 22:30 UTC | `MONGO_URL` secret |

A new web address must be added to Firebase's authorized domains and to the API's `CORS_ORIGINS`.

## Contributing

Ideas and fixes are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems [privately](SECURITY.md). Changes are listed in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE). Prices come from Yahoo Finance and are for learning, not investment advice. DhanMantri is not affiliated with NSE or Yahoo.
