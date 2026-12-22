import argparse
import logging
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import yfinance as yf

from config import CATALOG, FETCH_START, FETCH_WORKERS, LOG_LEVEL, WRITE_LEGACY

logging.basicConfig(
    level=LOG_LEVEL,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
# db.CommandLogger already logs each command concisely
logging.getLogger("pymongo").setLevel(logging.WARNING)
yf.config.network.retries = 2
if LOG_LEVEL == "DEBUG":
    # Logs every outgoing Yahoo Finance HTTP request and response
    yf.config.debug.logging = True

import db  # noqa: E402
from fetcher import fetch_history, fetch_info  # noqa: E402
from transform import check_replacement, fundamentals, keep_latest, summarize, to_columns  # noqa: E402

logger = logging.getLogger("dhanmantri")


def update(entry, stored):
    """Download, check and store one symbol. Returns its last trading date."""
    symbol = entry["symbol"]
    started = time.perf_counter()
    columns = to_columns(fetch_history(symbol, FETCH_START), entry.get("historyFrom"),
                         needs_volume=entry["type"] == "equity")
    rows, tail = stored
    check_replacement(columns, rows)
    columns = keep_latest(columns, tail)
    info = fetch_info(symbol) if entry["type"] == "equity" else None
    db.save_symbol(entry, columns, summarize(columns), fundamentals(info, columns["c"][-1]) if info else None)
    if WRITE_LEGACY:
        db.append_legacy(entry, columns)
    logger.info("%s: %d rows to %s (%.1fs)", symbol, len(columns["t"]), columns["t"][-1],
                time.perf_counter() - started)
    return columns["t"][-1]


def run():
    started = time.perf_counter()
    stored = db.stored_tails()
    dates, failed = [], []

    def task(entry):
        try:
            dates.append(update(entry, stored.get(entry["symbol"], (None, None))))
        except Exception as error:
            logger.error("%s not updated, keeping the stored data: %s", entry["symbol"], error)
            failed.append(entry["symbol"])

    with ThreadPoolExecutor(FETCH_WORKERS) as pool:
        list(pool.map(task, CATALOG))

    if dates:
        db.save_meta({"lastDate": max(dates), "updated": len(dates), "failed": sorted(failed)})
    logger.info("Done: %d of %d symbols in %.1fs", len(dates), len(CATALOG),
                time.perf_counter() - started)
    return not failed


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Refresh DhanMantri market data")
    parser.add_argument("--drop-legacy", action="store_true",
                        help="remove the v2 STOCKS collection instead of fetching")
    if parser.parse_args().drop_legacy:
        db.drop_legacy()
    elif not run():
        sys.exit(1)
