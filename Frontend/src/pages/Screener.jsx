import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { Change, LoadError, StarButton } from "../components/ui";
import { decimal, large, price } from "../lib/format";
import { prefetchStock, useMarket } from "../lib/queries";

const COLUMNS = [
  { id: "price", label: "Price", value: (s) => s.quote.price, show: (s) => price(s.quote.price, s.currency) },
  { id: "day", label: "Day", value: (s) => s.quote.changePct, show: (s) => <Change value={s.quote.changePct} /> },
  { id: "1y", label: "1 year", value: (s) => s.returns["1y"], show: (s) => <Change value={s.returns["1y"]} digits={1} /> },
  { id: "5y", label: "5 years", value: (s) => s.returns["5y"], show: (s) => <Change value={s.returns["5y"]} digits={1} /> },
  { id: "value", label: "Company value", value: (s) => s.stats?.marketCap, show: (s) => large(s.stats?.marketCap, s.currency) },
  { id: "pe", label: "P/E", value: (s) => s.stats?.pe, show: (s) => decimal(s.stats?.pe, 1) },
  { id: "yield", label: "Dividend", value: (s) => s.stats?.dividendYield, show: (s) => (s.stats?.dividendYield == null ? "–" : `${decimal(s.stats.dividendYield)}%`) },
];

// Ready-made answers to common questions; each is just a sort and a filter
const PRESETS = [
  { label: "Largest companies", params: {} },
  { label: "Low P/E", params: { sort: "pe", dir: "asc" } },
  { label: "High dividends", params: { sort: "yield" } },
  { label: "Best 5 years", params: { sort: "5y" } },
  { label: "Fell most this year", params: { sort: "1y", dir: "asc" } },
];

const LISTS = [["nifty50", "NIFTY 50"], ["other", "Other tracked stocks"], ["all", "All stocks"]];

export default function Screener() {
  const { data, isError, refetch } = useMarket();
  const [params, setParams] = useSearchParams();
  const column = COLUMNS.find((c) => c.id === params.get("sort")) ?? COLUMNS[4];
  const ascending = params.get("dir") === "asc";
  const list = params.get("list") ?? "nifty50";
  const sector = params.get("sector") ?? "";

  const update = (patch) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(patch)) if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true, preventScrollReset: true });

  const inList = useMemo(() => (data?.stocks ?? []).filter((s) => s.type === "equity" && (list === "all" || s.inNifty50 === (list === "nifty50"))), [data, list]);
  const sectors = useMemo(() => [...new Set(inList.map((s) => s.sector))].sort(), [inList]);
  const rows = useMemo(() => inList
    .filter((s) => !sectors.includes(sector) || s.sector === sector)
    .sort((a, b) => {
      const [x, y] = [column.value(a), column.value(b)];
      // Unknown values stay at the bottom in both directions
      if (x == null || y == null) return (x == null) - (y == null);
      return ascending ? x - y : y - x;
    }), [inList, sectors, sector, column, ascending]);

  const sortBy = (id) => update({ sort: id, dir: id === column.id && !ascending ? "asc" : null });

  return (
    <div className="page pt-4 md:pt-8">
      <h1 className="text-[clamp(2.1rem,4.6vw,4rem)]">Stock screener</h1>

      <div className="mt-8 flex flex-wrap items-end gap-3">
        {PRESETS.map(({ label, params: preset }) => (
          <button key={label} type="button" className="button button-quiet" onClick={() => update({ sort: null, dir: null, ...preset })}>{label}</button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-end gap-4">
        <label className="grid gap-1 font-medium">Stocks
          <select className="field w-56" value={list} onChange={(e) => update({ list: e.target.value === "nifty50" ? null : e.target.value, sector: null })}>{LISTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <label className="grid gap-1 font-medium">Sector
          <select className="field w-72 max-w-full" value={sectors.includes(sector) ? sector : ""} onChange={(e) => update({ sector: e.target.value })}><option value="">All sectors</option>{sectors.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        {data && <p className="py-2.5 text-muted" role="status">{rows.length} {rows.length === 1 ? "stock" : "stocks"}</p>}
      </div>

      {isError ? <div className="mt-8"><LoadError what="Stocks" onRetry={refetch} /></div> : !data ? <div className="skeleton mt-8 h-[60vh]" role="status" aria-label="Loading stocks" /> : (
        <div className="mt-6 overflow-x-auto max-md:-mx-4" tabIndex={0} role="region" aria-label="Stocks table">
          <table className="w-full min-w-[64rem] text-right">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="sticky left-0 z-1 bg-ground py-1 pl-4 text-left font-medium text-muted md:pl-0">Company</th>
                {COLUMNS.map(({ id, label }) => {
                  const on = id === column.id;
                  const Icon = ascending ? ArrowUp : ArrowDown;
                  return (
                    <th key={id} scope="col" aria-sort={on ? (ascending ? "ascending" : "descending") : undefined} className="font-medium">
                      <button type="button" onClick={() => sortBy(id)} className={`inline-flex min-h-11 items-center gap-1 px-2 hover:text-text ${on ? "text-text" : "text-muted"}`}>{on && <Icon size={16} aria-hidden="true" />}{label}</button>
                    </th>
                  );
                })}
                <td />
              </tr>
            </thead>
            <tbody>
              {rows.map((stock) => (
                <tr key={stock.symbol} className="group border-b border-line hover:bg-raised">
                  <th scope="row" className="sticky left-0 z-1 max-w-56 bg-ground py-2 pl-4 text-left font-normal group-hover:bg-raised md:max-w-80 md:pl-2">
                    <Link to={`/stocks/${stock.slug}`} viewTransition onPointerEnter={() => prefetchStock(stock.symbol)} className="block">
                      <span className="block truncate font-semibold">{stock.name}</span>
                      <span className="block truncate text-sm text-muted">{stock.sector}</span>
                    </Link>
                  </th>
                  {COLUMNS.map(({ id, show }) => <td key={id} className="px-2 whitespace-nowrap">{show(stock)}</td>)}
                  <td><StarButton symbol={stock.symbol} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
