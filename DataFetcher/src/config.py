import json
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

MONGO_URL = os.getenv("MONGO_URL")
MONGO_DB = os.getenv("MONGO_DB", "stockdata")

# First date to load for every symbol
FETCH_START = os.getenv("FETCH_START", "2000-01-01")
# Parallel Yahoo Finance downloads; keep it low to stay polite
FETCH_WORKERS = int(os.getenv("FETCH_WORKERS", "4"))

LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()

# The one list of tracked stocks, shared with the backend and the frontend
CATALOG_PATH = Path(__file__).resolve().parents[2] / "shared" / "stocks.json"
CATALOG = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
