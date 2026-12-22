import { useQuery } from "@tanstack/react-query";
import { GitCompareArrows, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import PriceChart from "../components/PriceChart";
import TradeForm from "../components/TradeForm";
import { Change, LoadError, StarButton } from "../components/ui";
import WhatIf from "../components/WhatIf";
import { bySlug } from "../lib/catalog";
import { count, day, decimal, large, price } from "../lib/format";
import { historyQuery, prefetchStock, useMarket } from "../lib/queries";
import NotFound from "./NotFound";

const PERIODS = [["1w", "1 week"], ["1m", "1 month"], ["6m", "6 months"], ["ytd", "This year"], ["1y", "1 year"], ["3y", "3 years"], ["5y", "5 years"]];

function Facts({ stock, live }) {
  const { quote, stats = {}, currency } = live;
  const shown = stock.type === "index" ? undefined : currency;
  const at = Math.min(Math.max((quote.price - live.low52) / (live.high52 - live.low52 || 1), 0), 1) * 100;
  const facts = [
    ["Company value", stats.marketCap != null && large(stats.marketCap, currency)],
    ["P/E ratio", stats.pe != null && decimal(stats.pe, 1)],
    ["P/B ratio", stats.pb != null && decimal(stats.pb, 1)],
    ["Earnings per share", stats.eps != null && price(stats.eps, currency)],
    ["Dividend yield", stats.dividendYield != null && `${decimal(stats.dividendYield)}%`],
    ["Return on equity", stats.roe != null && `${decimal(stats.roe, 1)}%`],
    ["Volume", quote.volume > 0 && count(quote.volume)],
    ["Industry", live.industry],
  ].filter(([, value]) => value);

  return (
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
      <section aria-labelledby="returns">
        <h2 id="returns" className="text-3xl">Returns</h2>
        <dl className="mt-4 grid grid-cols-2 gap-x-8 sm:grid-cols-3">
          {PERIODS.map(([key, label]) => (
            <div key={key} className="border-b border-line py-3"><dt className="text-muted">{label}</dt><dd className="text-xl"><Change value={live.returns[key]} digits={1} /></dd></div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">Dividends included.</p>
      </section>
      <section aria-labelledby="figures">
        <h2 id="figures" className="text-3xl">Key figures</h2>
        <div className="mt-5">
          <div className="flex justify-between text-muted"><span>52-week low</span><span>52-week high</span></div>
          <div className="relative my-2 h-2 rounded-full bg-line"><span className="absolute top-1/2 size-4 -translate-1/2 rounded-full bg-brand ring-3 ring-ground" style={{ left: `${at}%` }} /></div>
          <div className="flex justify-between font-semibold"><span>{price(live.low52, shown)}</span><span>{price(live.high52, shown)}</span></div>
        </div>
        <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-3"><dt className="text-muted">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>
          ))}
        </dl>
      </section>
    </div>
  );
}

function StockPage({ stock }) {
  const { data: market, bySymbol, isError: marketFailed, refetch: refetchMarket } = useMarket();
  const history = useQuery(historyQuery(stock.symbol));
  const [buying, setBuying] = useState(false);
  const live = bySymbol.get(stock.symbol);
  const isIndex = stock.type === "index";
  const peers = market?.stocks.filter((s) => s.sector === stock.sector && s.symbol !== stock.symbol) ?? [];

  return (
    <div className="page pt-4 md:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <h1 className="w-fit text-[clamp(2.1rem,4.6vw,4rem)] [view-transition-name:stock]">{stock.name}</h1>
          <p className="mt-2 text-muted">{isIndex ? "India's 50 largest listed companies in one index" : `${stock.exchange}: ${stock.ticker}, ${stock.sector}`}</p>
        </div>
        {live && (
          <div className="md:text-right">
            <p className="flex items-baseline gap-4 text-4xl font-semibold md:justify-end md:text-5xl" data-testid="price">{price(live.quote.price, isIndex ? undefined : stock.currency)}<Change value={live.quote.changePct} className="text-2xl" /></p>
            <p className="mt-1 text-muted">Closing price, {day(live.quote.date)}</p>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <StarButton symbol={stock.symbol} showLabel />
        <Link to={`/compare?s=${[stock.slug, isIndex ? "reliance" : "nifty-50"].join(",")}`} viewTransition className="button button-quiet"><GitCompareArrows size={18} aria-hidden="true" />Compare</Link>
        {!isIndex && stock.currency === "INR" && <button type="button" className="button button-quiet" onClick={() => setBuying(true)}><Plus size={18} aria-hidden="true" />Practice buy</button>}
      </div>

      {stock.note && <p className="mt-6 max-w-3xl rounded-xl bg-raised px-5 py-4">{stock.note}</p>}

      <div className="mt-8">
        {history.isError ? <LoadError what="Price history" onRetry={history.refetch} /> : <PriceChart stock={stock} history={history.data} />}
      </div>

      {live && <div className="mt-16"><Facts stock={stock} live={live} /></div>}
      {marketFailed && <div className="mt-16"><LoadError what="Company figures" onRetry={refetchMarket} /></div>}

      {history.data && <div className="mt-20"><WhatIf stock={stock} history={history.data} /></div>}

      {peers.length > 0 && (
        <section className="mt-20" aria-labelledby="peers">
          <h2 id="peers" className="text-3xl">More in {stock.sector}</h2>
          <ul className="mt-5 flex flex-wrap gap-3">
            {peers.map((peer) => (
              <li key={peer.symbol}><Link to={`/stocks/${peer.slug}`} viewTransition onPointerEnter={() => prefetchStock(peer.symbol)} className="button button-quiet">{peer.name}<Change value={peer.quote.changePct} /></Link></li>
            ))}
          </ul>
        </section>
      )}

      {buying && <TradeForm symbol={stock.symbol} onClose={() => setBuying(false)} />}
    </div>
  );
}

export default function Stock() {
  const { slug } = useParams();
  const stock = bySlug.get(slug);
  // The key gives every stock a fresh form and chart
  return stock ? <StockPage key={stock.symbol} stock={stock} /> : <NotFound />;
}
