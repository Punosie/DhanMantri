import stocks from "@shared/stocks.json";

export const catalog = stocks;
export const bySymbol = new Map(stocks.map((s) => [s.symbol, s]));
export const bySlug = new Map(stocks.map((s) => [s.slug, s]));
export const INDEX = "^NSEI";

export const stockPath = (symbol) => `/stocks/${bySymbol.get(symbol).slug}`;

/** Matches by ticker first, then by the start of a word in the name, then anywhere. */
export const search = (query, list = stocks) => {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  const rank = ({ ticker, name, sector }) => {
    const n = name.toLowerCase();
    if (ticker.toLowerCase().startsWith(q)) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(` ${q}`)) return 2;
    if (ticker.toLowerCase().includes(q) || n.includes(q)) return 3;
    return sector.toLowerCase().includes(q) ? 4 : null;
  };
  return list
    .map((stock) => [rank(stock), stock])
    .filter(([r]) => r !== null)
    .sort((a, b) => a[0] - b[0])
    .map(([, stock]) => stock);
};
