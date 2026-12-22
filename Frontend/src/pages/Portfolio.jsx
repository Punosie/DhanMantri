import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import StockSearch from "../components/StockSearch";
import TradeForm from "../components/TradeForm";
import { Change, Dialog, LoadError, Spark, StarButton } from "../components/ui";
import { useAccount } from "../lib/account";
import { bySymbol as listed, catalog } from "../lib/catalog";
import { portfolio } from "../lib/finance";
import { count, day, money, price, signedMoney } from "../lib/format";
import { prefetchStock, useIndexHistory, useMarket } from "../lib/queries";
import { userData, useUserData } from "../lib/userData";

const buyable = catalog.filter((s) => s.type === "equity" && s.currency === "INR");

function Summary({ totals }) {
  const gain = totals.value - totals.cost;
  const ahead = totals.benchmark != null && totals.value - totals.benchmark;
  return (
    <div className="mt-6 flex flex-wrap items-end gap-x-14 gap-y-6">
      <div>
        <p className="text-muted">Worth now</p>
        <p className="text-[clamp(2.6rem,6vw,4.5rem)] leading-none font-bold [font-stretch:112%]" data-testid="portfolio-value">{money(totals.value)}</p>
      </div>
      <p className="max-w-md text-lg">
        You put in {money(totals.cost)} and are {gain >= 0 ? "up" : "down"} <strong className={gain >= 0 ? "text-gain" : "text-loss"}>{money(Math.abs(gain))}</strong>.
        {totals.benchmark != null && ` The same money in the NIFTY 50 would be worth ${money(totals.benchmark)}, so you are ${money(Math.abs(ahead))} ${ahead >= 0 ? "ahead of" : "behind"} the market.`}
      </p>
    </div>
  );
}

function Position({ position, live }) {
  const stock = listed.get(position.symbol);
  const gain = position.value - position.cost;
  return (
    <li className="border-b border-line">
      <details>
        <summary className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-4 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <span><span className="block text-lg font-semibold">{stock.name}</span><span className="text-muted">{count(position.quantity)} shares</span></span>
          <span className="hidden text-right md:block"><span className="block text-sm text-muted">Average cost</span>{price(position.cost / position.quantity, "INR")}</span>
          <span className="hidden text-right md:block"><span className="block text-sm text-muted">Price</span>{price(live?.quote.price, "INR")}</span>
          <span className="text-right"><span className="block text-lg font-semibold">{money(position.value)}</span><Change value={(position.value / position.cost - 1) * 100} /> <span className="text-muted">{signedMoney(gain)}</span></span>
        </summary>
        <div className="pb-4">
          <ul>
            {position.trades.map((trade) => (
              <li key={trade.id} className="flex items-center justify-between gap-4 text-muted">
                <span>Bought {count(trade.quantity)} at {price(trade.price, "INR")} on {day(trade.date)}</span>
                <button type="button" onClick={() => userData.removeTrade(trade.id)} aria-label={`Remove purchase of ${count(trade.quantity)} ${stock.name} shares on ${day(trade.date)}`} className="grid size-11 place-items-center rounded-full hover:bg-raised hover:text-text"><Trash2 size={18} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <Link to={`/stocks/${stock.slug}`} viewTransition className="font-semibold underline underline-offset-4">Open {stock.name}</Link>
        </div>
      </details>
    </li>
  );
}

export default function Portfolio() {
  const { watchlist, trades } = useUserData();
  const { bySymbol, isError, refetch } = useMarket();
  const { data: index } = useIndexHistory(trades.length > 0);
  const { enabled, user, signIn } = useAccount();
  const [picking, setPicking] = useState(false);
  const [buying, setBuying] = useState(null);
  const ready = bySymbol.size > 0;
  const totals = useMemo(() => portfolio(trades, (s) => bySymbol.get(s)?.quote.price, index), [trades, bySymbol, index]);

  return (
    <div className="page pt-4 md:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="text-[clamp(2.1rem,4.6vw,4rem)]">Practice portfolio</h1>
        {trades.length > 0 && <button type="button" className="button button-primary" onClick={() => setPicking(true)}><Plus size={18} aria-hidden="true" />Practice buy</button>}
      </div>

      {isError && <div className="mt-8"><LoadError what="Prices" onRetry={refetch} /></div>}
      {trades.length === 0 ? (
        <div className="mt-6 max-w-2xl">
          <p className="text-xl">Buy at any day's closing price without real money, then see whether your picks beat the NIFTY 50.</p>
          <button type="button" className="button button-primary mt-6" onClick={() => setPicking(true)}><Plus size={18} aria-hidden="true" />Make your first practice buy</button>
        </div>
      ) : ready ? (
        <>
          <Summary totals={totals} />
          <ul className="mt-8 border-t border-line">{totals.positions.map((p) => <Position key={p.symbol} position={p} live={bySymbol.get(p.symbol)} />)}</ul>
          <p className="mt-3 text-sm text-muted">Dividends are not included. If a company splits its shares later, remove the purchase and add it again.</p>
        </>
      ) : !isError && <div className="skeleton mt-8 h-64" role="status" aria-label="Loading your portfolio" />}

      <section className="mt-20" aria-labelledby="watchlist">
        <h2 id="watchlist" className="text-3xl md:text-4xl">Watchlist</h2>
        {watchlist.length === 0 ? (
          <p className="mt-4 max-w-prose text-lg text-muted">Nothing here yet. Select the star next to any stock, for example in the <Link to="/screener" viewTransition className="text-text underline underline-offset-4">screener</Link>, to follow it here and on the market page.</p>
        ) : ready && (
          <ul className="mt-4">
            {watchlist.map((s) => bySymbol.get(s)).filter(Boolean).map((stock) => (
              <li key={stock.symbol} className="grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-line py-2 sm:grid-cols-[auto_1fr_6rem_auto]">
                <StarButton symbol={stock.symbol} />
                <Link to={`/stocks/${stock.slug}`} viewTransition onPointerEnter={() => prefetchStock(stock.symbol)} className="truncate font-semibold hover:underline">{stock.name}</Link>
                <Spark values={stock.spark} className="hidden h-8 w-24 sm:block" />
                <span className="text-right"><span className="block font-semibold">{price(stock.quote.price, stock.type === "index" ? undefined : stock.currency)}</span><Change value={stock.quote.changePct} /></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {enabled && !user && (trades.length > 0 || watchlist.length > 0) && (
        <div className="mt-16 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-raised p-6">
          <p className="max-w-prose text-lg">Your lists are saved in this browser only. Sign in to have them on all your devices.</p>
          <button type="button" className="button button-primary" onClick={signIn}>Sign in with Google</button>
        </div>
      )}

      {picking && <Dialog bare title="Choose a stock to buy" onClose={() => setPicking(false)} className="mt-[12vh]"><StockSearch list={buyable} onPick={(stock) => { setPicking(false); setBuying(stock.symbol); }} /></Dialog>}
      {buying && <TradeForm symbol={buying} onClose={() => setBuying(null)} />}
    </div>
  );
}
