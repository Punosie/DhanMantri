import { describe, expect, test } from "vitest";
import { addMonths, bollinger, ema, indexFrom, indexUpTo, invest, macd, portfolio, rangeStart, rebase, rsi, sma, xirr } from "../src/lib/finance";
import { squarify } from "../src/lib/treemap";

/** One trading day per date, from `start`. */
const history = (prices, start = "2020-01-01") => ({
  t: prices.map((_, i) => new Date(Date.parse(start) + i * 86_400_000).toISOString().slice(0, 10)),
  c: prices,
  a: prices,
});

test("dates: month arithmetic and lookups", () => {
  expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
  expect(addMonths("2024-01-15", -1)).toBe("2023-12-15");
  expect(addMonths("2024-12-31", -12)).toBe("2023-12-31");
  const days = ["2024-01-01", "2024-01-03"];
  expect([indexFrom(days, "2024-01-02"), indexFrom(days, "2025-01-01")]).toEqual([1, 2]);
  expect([indexUpTo(days, "2024-01-02"), indexUpTo(days, "2023-01-01")]).toEqual([0, -1]);
  expect(rangeStart(history(Array(400).fill(1)).t, "max")).toBe(0);
});

describe("indicators", () => {
  test("moving averages", () => {
    expect(sma([1, 2, 3, 4], 2)).toEqual([null, 1.5, 2.5, 3.5]);
    expect(ema([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3]);
    expect(ema([null, 2, 4, 6], 2)).toEqual([null, null, 3, 5]);
  });

  test("Bollinger bands", () => {
    const { upper, lower } = bollinger([1, 3], 2);
    expect([upper[1], lower[1], upper[0]]).toEqual([4, 0, null]);
  });

  test("RSI matches Wilder's published example", () => {
    const closes = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00];
    const values = rsi(closes);
    expect(values[13]).toBeNull();
    expect(values[14]).toBeCloseTo(70.46, 1);
    expect(values[15]).toBeCloseTo(66.25, 1);
    expect(rsi(Array(20).fill(5)).at(-1)).toBe(50);
  });

  test("MACD is zero for a flat price and positive in a rise", () => {
    expect(macd(Array(60).fill(10)).histogram.at(-1)).toBeCloseTo(0);
    expect(macd(Array.from({ length: 60 }, (_, i) => 10 + i)).line.at(-1)).toBeGreaterThan(0);
  });
});

describe("what-if", () => {
  test("a single purchase", () => {
    const result = invest(history(Array.from({ length: 367 }, (_, i) => (i < 366 ? 100 : 200))), { from: "2020-01-01", amount: 1000, mode: "once" });
    expect([result.invested, result.value]).toEqual([1000, 2000]);
    expect(result.yearly).toBeCloseTo(99.7, 0);
  });

  test("monthly purchases buy at each month's price", () => {
    const result = invest(history([...Array(31).fill(100), ...Array(29).fill(50), ...Array(10).fill(100)]), { from: "2020-01-01", amount: 100, mode: "monthly" });
    // 1 Jan at 100, 1 Feb at 50, 1 Mar at 100
    expect([result.invested, result.value, result.yearly]).toEqual([300, 400, null]);
  });

  test("nothing to buy after the last day", () => {
    expect(invest(history([1, 2]), { from: "2021-01-01", amount: 1, mode: "once" })).toBeNull();
  });

  test("yearly return of dated cash flows", () => {
    expect(xirr([{ day: "2020-01-01", amount: -100 }, { day: "2021-01-01", amount: 110 }])).toBeCloseTo(10, 0);
    expect(xirr([{ day: "2020-01-01", amount: -100 }, { day: "2022-01-01", amount: 25 }])).toBeCloseTo(-50, 0);
  });
});

test("compared series start at zero on the first common day and bridge holidays", () => {
  const a = { t: ["2024-01-01", "2024-01-02", "2024-01-03", "2024-01-04"], a: [5, 10, 20, 30] };
  const b = { t: ["2024-01-02", "2024-01-04"], a: [100, 150] };
  expect(rebase([a, b], "max")).toEqual({ days: ["2024-01-02", "2024-01-03", "2024-01-04"], series: [[0, 100, 200], [0, 0, 50]] });
});

test("portfolio totals and index benchmark", () => {
  const trades = [
    { symbol: "A", date: "2020-01-01", quantity: 2, price: 100 },
    { symbol: "A", date: "2020-01-02", quantity: 2, price: 200 },
    { symbol: "B", date: "2020-01-02", quantity: 1, price: 50 },
  ];
  const result = portfolio(trades, (s) => ({ A: 300, B: 40 })[s], history([10, 20, 40]));
  expect([result.cost, result.value, result.benchmark]).toEqual([650, 1240, 200 * 4 + 400 * 2 + 50 * 2]);
  expect(result.positions[0]).toMatchObject({ symbol: "A", quantity: 4, cost: 600, value: 1200 });
  expect(portfolio([], () => 1, null)).toMatchObject({ cost: 0, value: 0, benchmark: null });
});

test("treemap fills the area in proportion without overlaps", () => {
  const tiles = squarify([5, 3, 1, 1].map((weight) => ({ weight })), { x: 0, y: 0, w: 100, h: 50 });
  expect(tiles.map((t) => Math.round(t.w * t.h))).toEqual([2500, 1500, 500, 500]);
  for (const [i, p] of tiles.entries()) for (const q of tiles.slice(i + 1)) {
    const apart = p.x + p.w <= q.x + 1e-6 || q.x + q.w <= p.x + 1e-6 || p.y + p.h <= q.y + 1e-6 || q.y + q.h <= p.y + 1e-6;
    expect(apart).toBe(true);
  }
  expect(squarify([], { x: 0, y: 0, w: 1, h: 1 })).toEqual([]);
});
