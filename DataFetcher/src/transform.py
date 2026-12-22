"""Pure functions that turn Yahoo Finance data into the documents the API serves."""
import math
from bisect import bisect_right
from datetime import date, timedelta

# A new download may not lose more than this share of the stored rows
MAX_ROW_LOSS = 0.05
# Yahoo has the odd broken row; more than this share means the response itself is bad
MAX_BAD_ROWS = 0.02

# A jump beyond this ratio that fully reverts within a few rows is a feed error
SPIKE_RATIO = 1.5
SPIKE_MAX_ROWS = 5
SPIKE_TOLERANCE = 0.15

SPARK_POINTS = 30

INFO_FIELDS = {
    "marketCap": "marketCap",
    "pe": "trailingPE",
    "pb": "priceToBook",
    "eps": "trailingEps",
    "dividendYield": "dividendYield",
    "roe": "returnOnEquity",
    "beta": "beta",
}


class BadData(ValueError):
    """The download is not safe to store."""


def _number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return value if math.isfinite(value) else None


def _spike_rows(close):
    """Indexes of short runs that jump far away and come straight back."""
    spikes = set()
    for i in range(1, len(close)):
        before = close[i - 1]
        if i - 1 in spikes or 1 / SPIKE_RATIO < close[i] / before < SPIKE_RATIO:
            continue
        for j in range(i + 1, min(i + 1 + SPIKE_MAX_ROWS, len(close))):
            if abs(close[j] / before - 1) <= SPIKE_TOLERANCE:
                spikes.update(range(i, j))
                break
    return spikes


def to_columns(frame, history_from=None, needs_volume=False):
    """Column arrays from an unadjusted yfinance frame (prices are split-adjusted).

    Dates are the exchange's own trading day as YYYY-MM-DD, so NSE candles do not
    slip to the previous day in UTC. With `needs_volume`, days without a single
    trade are skipped: Yahoo fills old market holidays with wrong prices.
    """
    columns = {"t": [], "o": [], "h": [], "l": [], "c": [], "a": [], "v": []}
    bad = 0
    rows = zip(frame.index, frame["Open"], frame["High"], frame["Low"],
               frame["Close"], frame["Adj Close"], frame["Volume"])
    for stamp, o, h, l, c, a, v in rows:
        if not all(math.isfinite(x) and x > 0 for x in (o, h, l, c, a)):
            bad += 1
            continue
        day = stamp.strftime("%Y-%m-%d")
        volume = int(v) if math.isfinite(v) else 0
        if (history_from and day < history_from) or (needs_volume and volume == 0):
            continue
        columns["t"].append(day)
        for key, value in zip("ohlc", (o, h, l, c)):
            columns[key].append(round(float(value), 2))
        columns["a"].append(round(float(a), 4))
        columns["v"].append(volume)

    spikes = _spike_rows(columns["c"])
    if spikes:
        columns = {key: [x for i, x in enumerate(values) if i not in spikes]
                   for key, values in columns.items()}

    if not columns["t"]:
        raise BadData("no usable rows")
    if bad > MAX_BAD_ROWS * len(frame):
        raise BadData(f"{bad} of {len(frame)} rows are invalid")
    if any(x >= y for x, y in zip(columns["t"], columns["t"][1:])):
        raise BadData("dates are not strictly increasing")
    return columns


def check_replacement(columns, stored_rows):
    """Refuse to replace good history with a truncated download."""
    if stored_rows and len(columns["t"]) < stored_rows * (1 - MAX_ROW_LOSS):
        raise BadData(f"only {len(columns['t'])} rows, {stored_rows} are stored")


def keep_latest(columns, tail):
    """Add stored days that the download does not have yet.

    For some hours after midnight Yahoo blanks the last day's close. `tail` holds the
    newest stored rows; they are used only while both sides agree on the price scale.
    """
    last = columns["t"][-1]
    if not tail or tail["t"][-1] <= last:
        return columns
    if last not in tail["t"]:
        raise BadData(f"ends {last}, stored data ends {tail['t'][-1]}")
    i = tail["t"].index(last)
    if abs(tail["c"][i] / columns["c"][-1] - 1) > 0.01:
        return columns  # a split just rewrote the history, so the stored rows no longer fit
    return {key: values + tail[key][i + 1:] for key, values in columns.items()}


def _months_before(day, months):
    month = day.month - 1 - months
    year, month = day.year + month // 12, month % 12 + 1
    last = (date(year + month // 12, month % 12 + 1, 1) - timedelta(days=1)).day
    return date(year, month, min(day.day, last))


def period_returns(columns):
    """Total returns in percent (dividends included), None when history is too short."""
    days, adjusted = columns["t"], columns["a"]
    last = date.fromisoformat(days[-1])
    starts = {
        "1w": last - timedelta(days=7),
        "1m": _months_before(last, 1),
        "3m": _months_before(last, 3),
        "6m": _months_before(last, 6),
        "ytd": date(last.year - 1, 12, 31),
        "1y": _months_before(last, 12),
        "3y": _months_before(last, 36),
        "5y": _months_before(last, 60),
    }
    result = {}
    for name, start in starts.items():
        # Last close on or before the start date
        i = bisect_right(days, start.isoformat()) - 1
        result[name] = round((adjusted[-1] / adjusted[i] - 1) * 100, 2) if i >= 0 else None
    return result


def summarize(columns):
    """Latest quote and price statistics for lists, tiles and the stock header."""
    close = columns["c"]
    last = close[-1]
    previous = close[-2] if len(close) > 1 else last
    year_ago = _months_before(date.fromisoformat(columns["t"][-1]), 12).isoformat()
    since = bisect_right(columns["t"], year_ago)
    since = min(since, len(close) - 1)
    return {
        "quote": {
            "date": columns["t"][-1],
            "price": last,
            "change": round(last - previous, 2),
            "changePct": round((last / previous - 1) * 100, 2),
            "open": columns["o"][-1],
            "high": columns["h"][-1],
            "low": columns["l"][-1],
            "volume": columns["v"][-1],
        },
        "high52": max(columns["h"][since:]),
        "low52": min(columns["l"][since:]),
        "returns": period_returns(columns),
        "spark": close[-SPARK_POINTS:],
        "firstDate": columns["t"][0],
        "rows": len(close),
    }


def fundamentals(info):
    """The company figures we show; None for anything Yahoo does not report."""
    stats = {ours: _number(info.get(theirs)) for ours, theirs in INFO_FIELDS.items()}
    if stats["roe"] is not None:
        stats["roe"] = round(stats["roe"] * 100, 2)
    if stats["marketCap"] is None:
        # Yahoo leaves this out at times while still reporting its two parts
        shares = _number(info.get("impliedSharesOutstanding")) or _number(info.get("sharesOutstanding"))
        price = _number(info.get("currentPrice")) or _number(info.get("regularMarketPrice"))
        stats["marketCap"] = round(shares * price) if shares and price else None
    return {"stats": stats, "industry": info.get("industry"), "website": info.get("website")}
