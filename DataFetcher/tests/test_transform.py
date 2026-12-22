import sys
import unittest
from datetime import date
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from config import CATALOG  # noqa: E402
from transform import (BadData, _months_before, check_replacement, fundamentals,  # noqa: E402
                       keep_latest, period_returns, summarize, to_columns)


def frame(closes, start="2024-01-01", tz="Asia/Kolkata", adjusted=None):
    index = pd.date_range(start, periods=len(closes), freq="D", tz=tz)
    return pd.DataFrame({"Open": closes, "High": [c + 1 for c in closes], "Low": [c - 1 for c in closes],
                         "Close": closes, "Adj Close": adjusted or closes, "Volume": 10}, index=index)


class ToColumns(unittest.TestCase):
    def test_keeps_the_exchange_trading_day(self):
        self.assertEqual(to_columns(frame([10.0, 11.0]))["t"], ["2024-01-01", "2024-01-02"])

    def test_skips_a_rare_bad_row(self):
        closes = [10.0] * 99 + [float("nan")]
        self.assertEqual(len(to_columns(frame(closes))["t"]), 99)

    def test_removes_reverting_spikes_but_keeps_real_drops(self):
        self.assertEqual(to_columns(frame([10.0, 50.0, 51.0, 10.5]))["c"], [10.0, 10.5])
        self.assertEqual(to_columns(frame([10.0, 5.0, 5.1, 5.2]))["c"], [10.0, 5.0, 5.1, 5.2])
        self.assertEqual(len(to_columns(frame([10.0, 13.0, 10.0]))["c"]), 3)

    def test_history_start_and_days_without_trades(self):
        data = frame([10.0, 11.0, 12.0])
        data["Volume"] = [5, 5, 0]
        self.assertEqual(to_columns(data, "2024-01-02", needs_volume=True)["t"], ["2024-01-02"])
        self.assertEqual(len(to_columns(data)["t"]), 3)  # an index may report no volume

    def test_rejects_empty_and_mostly_bad_data(self):
        for closes in ([], [10.0, float("nan")], [10.0, 0.0]):
            with self.assertRaises(BadData):
                to_columns(frame(closes))


class Replacement(unittest.TestCase):
    columns = {"t": [f"2024-01-{d:02}" for d in range(1, 21)]}

    def test_accepts_first_load_and_growth(self):
        check_replacement(self.columns, None)
        check_replacement(self.columns, 19)

    def test_rejects_truncated_history(self):
        with self.assertRaises(BadData):
            check_replacement(self.columns, 100)


class KeepLatest(unittest.TestCase):
    def setUp(self):
        self.stored = to_columns(frame([10.0, 11.0, 12.0]))
        self.lagging = to_columns(frame([10.0, 11.0]))

    def test_keeps_a_stored_close_the_download_lacks(self):
        self.assertEqual(keep_latest(self.lagging, self.stored), self.stored)
        self.assertEqual(keep_latest(self.lagging, None), self.lagging)
        self.assertEqual(keep_latest(self.stored, self.lagging), self.stored)

    def test_does_not_mix_price_scales_after_a_split(self):
        split = to_columns(frame([5.0, 5.5]))
        self.assertEqual(keep_latest(split, self.stored), split)

    def test_rejects_history_that_ends_long_ago(self):
        with self.assertRaises(BadData):
            keep_latest(to_columns(frame([10.0], start="2023-01-01")), self.stored)


class Summary(unittest.TestCase):
    def test_months_before_clamps_to_month_end(self):
        self.assertEqual(_months_before(date(2024, 3, 31), 1), date(2024, 2, 29))
        self.assertEqual(_months_before(date(2024, 1, 15), 1), date(2023, 12, 15))
        self.assertEqual(_months_before(date(2024, 12, 5), 12), date(2023, 12, 5))

    def test_quote_and_52_week_range(self):
        result = summarize(to_columns(frame([500.0] + [100.0] * 400 + [110.0])))
        self.assertEqual(result["quote"]["changePct"], 10.0)
        self.assertEqual(result["high52"], 111.0)  # the 500 is over a year old
        self.assertEqual(result["low52"], 99.0)
        self.assertEqual(len(result["spark"]), 30)

    def test_returns_use_adjusted_prices_and_need_history(self):
        closes = [100.0] * 40
        result = period_returns(to_columns(frame(closes, adjusted=[50.0] * 39 + [100.0])))
        self.assertEqual(result["1m"], 100.0)
        self.assertIsNone(result["1y"])

    def test_single_row(self):
        self.assertEqual(summarize(to_columns(frame([10.0])))["quote"]["change"], 0)

    def test_fundamentals_ignore_non_numbers(self):
        stats = fundamentals({"trailingPE": "Infinity", "returnOnEquity": 0.455})["stats"]
        self.assertIsNone(stats["pe"])
        self.assertEqual(stats["roe"], 45.5)

    def test_a_missing_market_value_is_worked_out_from_its_parts(self):
        info = {"marketCap": None, "sharesOutstanding": 100, "currentPrice": 2.5}
        self.assertEqual(fundamentals(info)["stats"]["marketCap"], 250)
        self.assertEqual(fundamentals({"sharesOutstanding": 100}, close=3)["stats"]["marketCap"], 300)
        self.assertIsNone(fundamentals({"sharesOutstanding": 100})["stats"]["marketCap"])


class Catalog(unittest.TestCase):
    def test_unique_and_complete(self):
        self.assertEqual(sum(e["inNifty50"] for e in CATALOG), 50)
        for key in ("symbol", "slug"):
            self.assertEqual(len({e[key] for e in CATALOG}), len(CATALOG))


if __name__ == "__main__":
    unittest.main()
