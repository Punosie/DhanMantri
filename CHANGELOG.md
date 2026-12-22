# Changelog

## 3.1.0 (December 2026)

### Added
- A home page that shows today's market on a laptop and a phone, drawn from the day's data
- Clicking the laptop grows its screen into the market page

### Changed
- The market heatmap moved from `/` to `/market`, and the installed app opens there

### Fixed
- The header no longer runs off the screen on tablets

## 3.0.0 (December 2026)

### Added
- Market heatmap, stock screener, comparison of up to four stocks, and a practice portfolio measured against the NIFTY 50
- "What if I'd invested" calculator for single and monthly investments
- RSI, MACD, Bollinger bands and moving averages
- Google sign-in that syncs the watchlist and portfolio between devices
- A page for every stock, with structured data, a full sitemap and social images
- Light and dark themes, a new logo, and keyboard search (`Ctrl+K`)

### Changed
- Price history is reloaded in full every day. Adding only new days left older prices wrong after splits and dividends.
- The API serves compressed data from memory. A full history went from 257 KB to about 107 KB.
- Changing the chart range or type no longer makes a request, and changing page no longer reloads
- The stock list matches the current NIFTY 50 and lives in `shared/stocks.json`
- License changed to MIT

## 2.x
Line and candlestick charts for NIFTY 50 stocks, moving averages, date ranges and market news.
