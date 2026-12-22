# DhanMantri DataFetcher

Loads daily prices and company figures for every stock in [`shared/stocks.json`](../shared/stocks.json) from Yahoo Finance into MongoDB. A full refresh of 69 symbols since 2000 takes about 20 seconds.

## Run it

```bash
uv venv --python 3.14 && uv pip install -r requirements.txt
cp .env.example .env                # set MONGO_URL
cd src && ../.venv/Scripts/python main.py      # macOS/Linux: ../.venv/bin/python main.py
cd .. && .venv/Scripts/python -m unittest discover -s tests
```

## Why every run reloads the full history

Yahoo rewrites past prices after every split and dividend. Appending only new days leaves the older rows on the old scale, so a chart shows a crash that never happened. Reloading costs the same number of requests and corrects itself.

A download replaces stored data only if it passes these checks:

- it is not empty, and at most 2% of its rows are invalid
- it has at least 95% of the stored rows

For some hours after midnight Yahoo blanks the last day's close. If that close is already stored, it is kept.

Otherwise the stored data stays, the symbol is listed in `meta.failed`, and the job exits with an error.

Known feed errors are cleaned: stock days without a single trade, short spikes that fully revert, and rows before `historyFrom` (the listing date) in the catalogue.

## Collections

| Collection | One document per | Contents |
| --- | --- | --- |
| `candles` | symbol | Column arrays: `t` dates, `o` `h` `l` `c` split-adjusted prices, `a` close adjusted for dividends too, `v` volume |
| `stocks` | symbol | Catalogue fields, latest quote, 52-week range, returns, sparkline, company figures |
| `meta` | – | `version` changes on every load, `lastDate`, `failed` |

Dates are the exchange's own trading day (`YYYY-MM-DD`). Returns include dividends.

## Schedule

The `Fetch stock data` GitHub Action runs on weekdays at 22:30 UTC, after both markets close. It needs the `MONGO_URL` repository secret.

To add a stock, add a line to `shared/stocks.json`.
