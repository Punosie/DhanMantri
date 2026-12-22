// Pure calculations over daily history columns: t dates, c close, a close adjusted for dividends.

/** Index of the first trading day on or after `day` (length when there is none). */
export const indexFrom = (days, day) => {
  let low = 0;
  let high = days.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (days[mid] < day) low = mid + 1;
    else high = mid;
  }
  return low;
};

/** Index of the last trading day on or before `day` (-1 when there is none). */
export const indexUpTo = (days, day) => {
  const i = indexFrom(days, day);
  return days[i] === day ? i : i - 1;
};

const pad = (n) => String(n).padStart(2, "0");

/** YYYY-MM-DD moved by whole months, clamped to the end of the month. */
export const addMonths = (day, months) => {
  const [y, m, d] = day.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = total % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${pad(month + 1)}-${pad(Math.min(d, last))}`;
};

export const RANGES = [
  { id: "1m", label: "1M", name: "1 month", months: 1 },
  { id: "6m", label: "6M", name: "6 months", months: 6 },
  { id: "1y", label: "1Y", name: "1 year", months: 12 },
  { id: "5y", label: "5Y", name: "5 years", months: 60 },
  { id: "10y", label: "10Y", name: "10 years", months: 120 },
  { id: "max", label: "Max", name: "All history" },
];

export const rangeStart = (days, id) => {
  const months = RANGES.find((r) => r.id === id)?.months;
  return months ? Math.min(indexFrom(days, addMonths(days.at(-1), -months)), days.length - 1) : 0;
};

export const sma = (values, period) => {
  let sum = 0;
  return values.map((value, i) => {
    sum += value;
    if (i >= period) sum -= values[i - period];
    return i >= period - 1 ? sum / period : null;
  });
};

export const ema = (values, period) => {
  const k = 2 / (period + 1);
  const seed = values.findIndex((v) => v !== null) + period - 1;
  let previous = null;
  let sum = 0;
  return values.map((value, i) => {
    if (value === null) return null;
    if (i <= seed) sum += value;
    if (i < seed) return null;
    previous = i === seed ? sum / period : value * k + previous * (1 - k);
    return previous;
  });
};

/** 20-day average with bands two standard deviations away. */
export const bollinger = (values, period = 20, width = 2) => {
  const middle = sma(values, period);
  const deviation = middle.map((mean, i) => {
    if (mean === null) return null;
    let squares = 0;
    for (let j = i - period + 1; j <= i; j += 1) squares += (values[j] - mean) ** 2;
    return Math.sqrt(squares / period);
  });
  return {
    upper: middle.map((m, i) => (m === null ? null : m + width * deviation[i])),
    lower: middle.map((m, i) => (m === null ? null : m - width * deviation[i])),
  };
};

/** Relative strength index with Wilder's smoothing. */
export const rsi = (values, period = 14) => {
  let gain = 0;
  let loss = 0;
  return values.map((value, i) => {
    if (i === 0) return null;
    const change = value - values[i - 1];
    const up = Math.max(change, 0);
    const down = Math.max(-change, 0);
    if (i <= period) {
      gain += up / period;
      loss += down / period;
      if (i < period) return null;
    } else {
      gain = (gain * (period - 1) + up) / period;
      loss = (loss * (period - 1) + down) / period;
    }
    if (loss === 0) return gain === 0 ? 50 : 100;
    return 100 - 100 / (1 + gain / loss);
  });
};

export const macd = (values, fast = 12, slow = 26, signalPeriod = 9) => {
  const quick = ema(values, fast);
  const slower = ema(values, slow);
  const line = slower.map((v, i) => (v === null ? null : quick[i] - v));
  const signal = ema(line, signalPeriod);
  return { line, signal, histogram: signal.map((v, i) => (v === null ? null : line[i] - v)) };
};

const YEAR_MS = 365.25 * 86_400_000;

/** Yearly return in percent of dated cash flows [{ day, amount }], or null when undefined. */
export const xirr = (flows) => {
  const start = Date.parse(flows[0].day);
  const timed = flows.map(({ day, amount }) => [(Date.parse(day) - start) / YEAR_MS, amount]);
  const value = (rate) => timed.reduce((sum, [years, amount]) => sum + amount / (1 + rate) ** years, 0);
  let low = -0.9999;
  let high = 100;
  if (value(low) * value(high) > 0) return null;
  for (let i = 0; i < 100; i += 1) {
    const mid = (low + high) / 2;
    if (value(low) * value(mid) <= 0) high = mid;
    else low = mid;
  }
  return low * 100;
};

/**
 * What an investment would be worth today, dividends reinvested.
 * mode "once" buys on the first trading day from `from`; "monthly" repeats every month.
 */
export const invest = ({ t, a }, { from, amount, mode }) => {
  const last = t.length - 1;
  const buys = [];
  for (let n = 0; ; n += 1) {
    const i = indexFrom(t, addMonths(from, n));
    if (i >= last) break;
    if (buys.at(-1) !== i) buys.push(i);
    if (mode === "once") break;
  }
  if (!buys.length) return null;

  const path = [];
  let units = 0;
  let next = 0;
  for (let i = buys[0]; i <= last; i += 1) {
    while (buys[next] === i) {
      units += amount / a[i];
      next += 1;
    }
    path.push({ day: t[i], invested: next * amount, value: units * a[i] });
  }
  const { invested, value } = path.at(-1);
  // A yearly rate from only a few months would be misleading
  const longEnough = Date.parse(t[last]) - Date.parse(t[buys[0]]) >= YEAR_MS;
  return {
    path,
    invested,
    value,
    start: t[buys[0]],
    yearly: longEnough ? xirr([...buys.map((i) => ({ day: t[i], amount: -amount })), { day: t[last], amount: value }]) : null,
  };
};

/** Series rebased to 0% on the first day they all have, for comparing different prices. */
export const rebase = (histories, rangeId) => {
  const end = histories.map((h) => h.t.at(-1)).sort()[0];
  const months = RANGES.find((r) => r.id === rangeId)?.months;
  const wanted = months ? addMonths(end, -months) : "";
  const start = [wanted, ...histories.map((h) => h.t[0])].sort().at(-1);
  const days = [...new Set(histories.flatMap((h) => h.t.slice(indexFrom(h.t, start), indexUpTo(h.t, end) + 1)))].sort();
  const series = histories.map((h) => {
    let i = Math.max(indexUpTo(h.t, start), 0);
    const base = h.a[i];
    // Markets close on different days; carry the last price across the gap
    return days.map((day) => {
      while (h.t[i + 1] <= day) i += 1;
      return (h.a[i] / base - 1) * 100;
    });
  });
  return { days, series };
};

/** Practice portfolio totals, and what the same money would be worth in the index. */
export const portfolio = (trades, priceOf, index) => {
  const bySymbol = new Map();
  for (const trade of trades) {
    const position = bySymbol.get(trade.symbol) ?? { symbol: trade.symbol, quantity: 0, cost: 0, trades: [] };
    position.quantity += trade.quantity;
    position.cost += trade.quantity * trade.price;
    position.trades.push(trade);
    bySymbol.set(trade.symbol, position);
  }
  const positions = [...bySymbol.values()]
    .map((p) => ({ ...p, value: p.quantity * (priceOf(p.symbol) ?? 0) }))
    .sort((x, y) => y.value - x.value);
  const sum = (key) => positions.reduce((total, p) => total + p[key], 0);
  const benchmark = index && trades.reduce((total, { date, quantity, price }) => {
    const i = Math.max(indexUpTo(index.t, date), 0);
    return total + (quantity * price * index.c.at(-1)) / index.c[i];
  }, 0);
  return { positions, cost: sum("cost"), value: sum("value"), benchmark: benchmark ?? null };
};
