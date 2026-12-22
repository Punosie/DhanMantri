import { useMemo, useState } from "react";
import { Link, useViewTransitionState } from "react-router";
import Heatmap from "../components/Heatmap";
import News from "../components/News";
import { Change, LoadError, Segmented, Spark } from "../components/ui";
import { INDEX } from "../lib/catalog";
import { day, decimal, price } from "../lib/format";
import { headlineFor, PERIODS, ranked } from "../lib/market";
import { prefetchStock, useMarket } from "../lib/queries";
import { useUserData } from "../lib/userData";

const HEADLINE = "col-start-1 row-start-1 max-w-[24ch] text-[clamp(2.1rem,4.6vw,4rem)]";

function StockRows({ title, stocks, changeOf, id }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-3xl">{title}</h2>
      <ul className="mt-4">
        {stocks.map((stock) => (
          <li key={stock.symbol} className="border-b border-line last:border-0">
            <Link to={`/stocks/${stock.slug}`} viewTransition onPointerEnter={() => prefetchStock(stock.symbol)} className="grid grid-cols-[1fr_auto_5.5rem] items-center gap-4 rounded-lg py-3 hover:bg-raised">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{stock.name}</span>
                <span className="text-sm text-muted">{price(stock.quote.price, stock.currency)}</span>
              </span>
              <Spark values={stock.spark} className="h-8 w-20" />
              <Change value={changeOf(stock)} className="justify-end" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Market() {
  const { data, bySymbol, isError, refetch } = useMarket();
  const { watchlist } = useUserData();
  const [periodId, setPeriodId] = useState("day");
  const period = PERIODS.find((p) => p.id === periodId);
  const members = useMemo(() => data?.stocks.filter((s) => s.inNifty50) ?? [], [data]);

  const order = ranked(members, period.changeOf);
  const index = bySymbol.get(INDEX);
  const watched = watchlist.map((s) => bySymbol.get(s)).filter(Boolean);

  // The laptop screen on the home page grows into this page
  const fromHome = useViewTransitionState("/");

  return (
    <div style={{ viewTransitionName: fromHome ? "market" : undefined }}>
      <div className="page flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-4 pb-6 md:pt-8">
        <div className="grid flex-1 basis-[26rem] items-end">
          <h1 className={HEADLINE}>
            {data ? headlineFor(period, members, data.lastDate) : "The NIFTY 50 at a glance"}
          </h1>
          {/* Holds room for every period's headline, so choosing one never moves the map */}
          {PERIODS.map((p) => (
            <p key={p.id} aria-hidden="true" className={`${HEADLINE} headline invisible select-none`}>
              {data ? headlineFor(p, members, data.lastDate) : `30 of 50 stocks rose ${p.spoken("2026-01-07")}`}
            </p>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          {index && (
            <Link to="/stocks/nifty-50" viewTransition onPointerEnter={() => prefetchStock(INDEX)} className="group">
              <span className="block text-muted group-hover:text-text">NIFTY 50, {day(data.lastDate)}</span>
              <span className="flex items-baseline gap-3 text-3xl font-semibold">{decimal(index.quote.price)}<Change value={period.changeOf(index)} className="text-xl" /></span>
            </Link>
          )}
          <Segmented label="Period" options={PERIODS} value={periodId} onChange={setPeriodId} />
        </div>
      </div>

      {isError ? <div className="page"><LoadError what="Market data" onRetry={refetch} /></div>
        : data ? <Heatmap stocks={members} changeOf={period.changeOf} full={period.full} label={period.spoken(data.lastDate)} />
          : <div className="skeleton h-[max(34rem,calc(100dvh-19rem))] rounded-none max-md:h-[44rem]" role="status" aria-label="Loading the market" />}
      <p className="page mt-3 text-sm text-muted">Tile size shows company value. Colour shows the change, from rani pink for losses to teal for gains. <Link to="/screener" viewTransition className="text-text underline underline-offset-4">View as a table</Link></p>

      {watched.length > 0 && <div className="page mt-16"><StockRows id="watched" title="Your watchlist" stocks={watched} changeOf={period.changeOf} /></div>}

      {data && (
        <div className="page mt-16 grid gap-x-16 gap-y-14 lg:grid-cols-2">
          <StockRows id="gainers" title="Biggest gains" stocks={order.slice(0, 5)} changeOf={period.changeOf} />
          <StockRows id="losers" title="Biggest losses" stocks={order.slice(-5).reverse()} changeOf={period.changeOf} />
        </div>
      )}

      <News />
    </div>
  );
}
