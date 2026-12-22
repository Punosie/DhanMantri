import { useQueries } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import StockSearch from "../components/StockSearch";
import { Change, Dialog, LoadError, Segmented } from "../components/ui";
import { bySlug, catalog } from "../lib/catalog";
import { linesOption } from "../lib/chartOptions";
import { RANGES, rebase } from "../lib/finance";
import { day, decimal, large, percent } from "../lib/format";
import { historyQuery, useMarket } from "../lib/queries";
import { PALETTE, useTheme } from "../lib/theme";

const EChart = lazy(() => import("../components/EChart"));
const MAX = 4;
const DEFAULT = "nifty-50,reliance,tcs,hdfcbank";

const ROWS = [
  ["Company value", (s) => (s.stats?.marketCap ? large(s.stats.marketCap, s.currency) : "–")],
  ["P/E ratio", (s) => decimal(s.stats?.pe, 1)],
  ["Dividend yield", (s) => (s.stats?.dividendYield == null ? "–" : `${decimal(s.stats.dividendYield)}%`)],
  ["1 year return", (s) => <Change value={s.returns["1y"]} digits={1} />],
  ["5 year return", (s) => <Change value={s.returns["5y"]} digits={1} />],
];

const readRange = (id) => (RANGES.some((r) => r.id === id) ? id : "5y");

const combine = (results) => ({
  histories: results.every((r) => r.data) ? results.map((r) => r.data) : null,
  failed: results.some((r) => r.isError),
  retry: () => results.filter((r) => r.isError).forEach((r) => r.refetch()),
});

/** The rebased series and the chart that draws them. */
const useComparison = (histories, stocks, range, palette) => {
  const data = useMemo(() => (histories?.length ? rebase(histories, range) : null), [histories, range]);
  const option = useMemo(() => data && linesOption({
    days: data.days,
    palette,
    format: (value) => percent(value, 0),
    lines: stocks.map((s, i) => ({ name: s.name, data: data.series[i], color: palette.series[i] })),
  }), [data, stocks, palette]);
  return { data, option };
};

export default function Compare() {
  const [params, setParams] = useSearchParams();
  const theme = useTheme();
  const { bySymbol } = useMarket();
  const [adding, setAdding] = useState(false);
  const wanted = params.get("s") ?? DEFAULT;
  const range = readRange(params.get("range"));
  const stocks = useMemo(() => [...new Set(wanted.split(","))].map((slug) => bySlug.get(slug)).filter(Boolean).slice(0, MAX), [wanted]);
  const { histories, failed, retry } = useQueries({ queries: stocks.map((s) => historyQuery(s.symbol)), combine });

  // The address holds the whole comparison, so it can be shared or bookmarked
  const update = (next) => setParams({ s: (next.stocks ?? stocks).map((s) => s.slug).join(","), range: next.range ?? range }, { replace: true, preventScrollReset: true });

  const palette = PALETTE[theme];
  const { data, option } = useComparison(histories, stocks, range, palette);

  return (
    <div className="page pt-4 md:pt-8">
      <h1 className="text-[clamp(2.1rem,4.6vw,4rem)]">Compare stocks</h1>
      <p className="mt-3 max-w-prose text-muted">Every line starts at zero on the same day, so you see who grew most. Dividends are included.</p>

      <ul className="mt-8 flex flex-wrap items-center gap-3">
        {stocks.map((stock, i) => (
          <li key={stock.symbol} className="flex min-h-11 items-center gap-2.5 rounded-full bg-raised pl-4 font-semibold">
            <span className="size-3 rounded-sm" style={{ background: palette.series[i] }} />
            <Link to={`/stocks/${stock.slug}`} viewTransition className="hover:underline">{stock.name}</Link>
            {data && <Change value={data.series[i].at(-1)} digits={0} />}
            <button type="button" aria-label={`Remove ${stock.name}`} onClick={() => update({ stocks: stocks.filter((s) => s !== stock) })} className="grid size-11 place-items-center rounded-full text-muted hover:text-text"><X size={18} aria-hidden="true" /></button>
          </li>
        ))}
        {stocks.length < MAX && <li><button type="button" className="button button-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" />Add a stock</button></li>}
      </ul>

      <div className="mt-6"><Segmented label="Time range" options={RANGES} value={range} onChange={(id) => update({ range: id })} /></div>

      <div className="mt-4 h-[26rem] md:h-[34rem]" data-testid="compare-chart">
        {failed ? <LoadError what="Price history" onRetry={retry} />
          : !stocks.length ? <p className="grid h-full place-items-center rounded-2xl bg-raised p-8 text-center text-lg">Add a stock to start comparing.</p>
            : option ? <Suspense fallback={<div className="skeleton h-full" />}><EChart option={option} className="h-full" label={stocks.map((s, i) => `${s.name} ${percent(data.series[i].at(-1), 0)}`).join(", ")} /></Suspense>
              : <div className="skeleton h-full" role="status" aria-label="Loading the comparison" />}
      </div>
      {data && <p className="mt-2 text-sm text-muted">From {day(data.days[0])}, the first day all of them traded in this range.</p>}

      {stocks.length > 0 && bySymbol.size > 0 && (
        <div className="mt-12 overflow-x-auto">
          <table className="w-full min-w-2xl text-left">
            <caption className="sr-only">Key figures side by side</caption>
            <thead><tr className="border-b border-line"><td />{stocks.map((s) => <th key={s.symbol} scope="col" className="py-3 pr-4 text-lg font-semibold">{s.name}</th>)}</tr></thead>
            <tbody>
              {ROWS.map(([label, render]) => (
                <tr key={label} className="border-b border-line"><th scope="row" className="py-3 pr-4 font-normal text-muted">{label}</th>{stocks.map((s) => <td key={s.symbol} className="py-3 pr-4 font-semibold">{bySymbol.has(s.symbol) ? render(bySymbol.get(s.symbol)) : "–"}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <Dialog bare title="Add a stock to compare" onClose={() => setAdding(false)} className="mt-[12vh]">
          <StockSearch list={catalog.filter((s) => !stocks.includes(s))} onPick={(stock) => { setAdding(false); update({ stocks: [...stocks, stock] }); }} />
        </Dialog>
      )}
    </div>
  );
}
