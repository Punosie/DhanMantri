# DhanMantri web app

React 19, Vite 8, Tailwind CSS 4 and ECharts 6.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on http://localhost:5173, using the API on port 5000 |
| `npm run build` | Production build, then one HTML file per page, the sitemap and a price snapshot |
| `npm run lint`, `npm test` | ESLint and unit tests |
| `npm run test:e2e` | Browser tests against a fresh build and the local API |
| `npm run icons` | App icons from `public/favicon.svg` |
| `npm run og`, `npm run product` | Social previews and README images from a running app; pass its URL after `--` |

## Structure

- `src/pages/`: one file per page
- `src/components/`: the heatmap, charts, search and shared controls
- `src/lib/finance.js`: returns, investment and indicator maths
- `src/lib/userData.js`: watchlist and practice trades, kept in the browser and synced after sign-in
- `src/lib/seo.js`: titles, descriptions and structured data, shared by the app and the build
- `scripts/prerender.mjs`: the build step that writes each page's HTML

Settings are listed in [`.env.example`](.env.example). All of them are optional.
