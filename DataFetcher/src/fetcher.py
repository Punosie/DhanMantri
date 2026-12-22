import logging
import time

import yfinance as yf

logger = logging.getLogger("dhanmantri.fetcher")

ATTEMPTS = 3


def _retry(label, call):
    for attempt in range(1, ATTEMPTS + 1):
        try:
            return call()
        except Exception as error:
            if attempt == ATTEMPTS:
                raise
            logger.warning("%s failed (%s), retrying", label, error)
            time.sleep(2 * attempt)


def fetch_history(symbol, start):
    """Full daily history. Yahoo rewrites past prices after every split and dividend,
    so appending only new days would leave the older rows wrong."""
    return _retry(f"History for {symbol}", lambda: yf.Ticker(symbol).history(
        start=start, interval="1d", auto_adjust=False, actions=False, raise_errors=True))


def fetch_info(symbol):
    """Company figures, or None when Yahoo has none right now."""
    try:
        return _retry(f"Info for {symbol}", lambda: yf.Ticker(symbol).info) or None
    except Exception as error:
        logger.warning("No company figures for %s: %s", symbol, error)
        return None
