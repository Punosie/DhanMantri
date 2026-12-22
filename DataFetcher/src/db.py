import logging
from datetime import datetime, time, timezone
from functools import cache
from zoneinfo import ZoneInfo

from pymongo import MongoClient, UpdateOne, monitoring

from config import CATALOG, LEGACY_COLLECTION, LEGACY_DAYS, LOG_LEVEL, MONGO_DB, MONGO_URL

logger = logging.getLogger("dhanmantri.db")


class CommandLogger(monitoring.CommandListener):
    """Logs every outgoing MongoDB command with its latency."""

    def started(self, event):
        pass

    def succeeded(self, event):
        logger.debug("mongo %s ok %.1fms", event.command_name, event.duration_micros / 1000)

    def failed(self, event):
        logger.warning("mongo %s failed %.1fms: %s", event.command_name,
                       event.duration_micros / 1000, event.failure)


@cache
def get_db():
    if not MONGO_URL:
        raise RuntimeError("MONGO_URL is not configured")
    listeners = [CommandLogger()] if LOG_LEVEL == "DEBUG" else []
    client = MongoClient(MONGO_URL, event_listeners=listeners, serverSelectionTimeoutMS=15000)
    client.admin.command("ping")
    logger.info("Connected to MongoDB %s", MONGO_DB)
    return client[MONGO_DB]


TAIL_ROWS = 5
COLUMNS = "tohlcav"


def stored_tails():
    """{symbol: (row count, newest rows)} of the stored history."""
    cursor = get_db().candles.aggregate([{"$project": {
        "rows": {"$size": "$t"}, **{key: {"$slice": [f"${key}", -TAIL_ROWS]} for key in COLUMNS}}}])
    return {d["_id"]: (d["rows"], {key: d[key] for key in COLUMNS}) for d in cursor}


def save_symbol(entry, columns, summary, company):
    """Replace a symbol's history and refresh its summary.

    Without `company` the previous company figures stay in place, and an unknown
    market value never replaces a known one: it sizes the stock on the heatmap.
    """
    symbol = entry["symbol"]
    db = get_db()
    db.candles.replace_one({"_id": symbol}, {"_id": symbol, **columns}, upsert=True)
    fields = {k: v for k, v in entry.items() if k != "symbol"} | summary
    if company:
        fields |= {k: v for k, v in company.items() if k != "stats"}
        fields |= {f"stats.{k}": v for k, v in company["stats"].items()
                   if k != "marketCap" or v is not None}
    db.stocks.update_one({"_id": symbol}, {"$set": fields}, upsert=True)


def save_meta(status):
    now = datetime.now(timezone.utc)
    get_db().meta.replace_one(
        {"_id": "market"},
        {"_id": "market", "version": now.strftime("%Y%m%d%H%M%S"), "updatedAt": now, **status},
        upsert=True)


@cache
def _legacy_collection():
    collection = get_db()[LEGACY_COLLECTION]
    collection.create_index([("Symbol", 1), ("Date", 1)])
    return collection


def append_legacy(entry, columns):
    """Recent candles in the v2 shape: one document per day, stamped at exchange midnight."""
    zone = ZoneInfo("Asia/Kolkata" if entry["exchange"] == "NSE" else "America/New_York")
    ops = []
    for i in range(-min(LEGACY_DAYS, len(columns["t"])), 0):
        day = datetime.fromisoformat(columns["t"][i]).date()
        stamp = datetime.combine(day, time(), zone).astimezone(timezone.utc)
        row = {"Open": columns["o"][i], "High": columns["h"][i], "Low": columns["l"][i],
               "Close": columns["c"][i], "Volume": columns["v"][i]}
        ops.append(UpdateOne({"Symbol": entry["symbol"], "Date": stamp}, {"$set": row}, upsert=True))
    _legacy_collection().bulk_write(ops, ordered=False)


def drop_legacy():
    """Remove the v2 collection, but only once every tracked symbol exists in the new one."""
    db = get_db()
    wanted = {entry["symbol"] for entry in CATALOG}
    missing = wanted - set(db.candles.distinct("_id"))
    if missing:
        raise RuntimeError(f"Not dropping {LEGACY_COLLECTION}, missing: {sorted(missing)}")
    count = db[LEGACY_COLLECTION].estimated_document_count()
    db.drop_collection(LEGACY_COLLECTION)
    logger.info("Dropped %s (%d documents)", LEGACY_COLLECTION, count)
