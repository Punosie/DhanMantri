import { ArrowRight, Search } from "lucide-react";
import { useMemo } from "react";
import { Link, useOutletContext, useViewTransitionState } from "react-router";
import { Laptop, Phone } from "../components/Device";
import MarketScreen from "../components/MarketScreen";
import Story from "../components/Story";
import { Change } from "../components/ui";
import { weekday } from "../lib/format";
import { HERO } from "../lib/landing";
import { PERIODS, ranked } from "../lib/market";
import { prefetchStock, useMarket } from "../lib/queries";
import { FAQ } from "../lib/seo";

const FEATURES = [
  {
    id: "charts", color: "#1faf9c", title: "Every stock, back to 2000",
    text: "Candles, moving averages, RSI, MACD and Bollinger bands. Changing the range is instant, because the whole history is already there.",
    to: "/stocks/bhartiartl", action: "Open a stock", image: "/product/stock.webp", phone: "/product/stock-phone.webp",
  },
  {
    id: "compare", color: "#d9a7ff", title: "Who really grew most?",
    text: "Put up to four stocks on one chart from the same starting day, dividends included. Share the link and you share the chart.",
    to: "/compare?s=tcs,icicibank,titan,nifty-50&range=5y", action: "Compare stocks", image: "/product/compare.webp",
  },
  {
    id: "practice", color: "#ff8fb3", title: "Practise with no real money",
    text: "Buy at any past closing price, then see whether you beat the NIFTY 50. It stays in your browser unless you sign in.",
    to: "/portfolio", action: "Start a practice portfolio", image: "/product/portfolio.webp",
  },
];

const [today] = PERIODS;

/** The day's biggest moves, each a way into a stock. */
function Movers({ members, lastDate }) {
  const order = ranked(members, today.changeOf);
  const moves = [...order.slice(0, 3), ...order.slice(-3).reverse()];
  return (
    <div className="screen relative z-2 bg-ground text-text">
      <div className="page flex min-h-18 items-center gap-x-8 gap-y-1 overflow-x-auto max-md:py-3">
        {lastDate && (
          <>
            <h2 className="shrink-0 text-base font-medium tracking-normal text-muted [font-stretch:100%]">{weekday(lastDate)}’s biggest moves</h2>
            <ul className="flex flex-1 justify-between gap-x-2">
              {moves.map((stock) => (
                <li key={stock.symbol}>
                  <Link to={`/stocks/${stock.slug}`} viewTransition onPointerEnter={() => prefetchStock(stock.symbol)} aria-label={`${stock.name}, open its page`} className="flex min-h-11 items-center gap-2 rounded-full px-3 whitespace-nowrap hover:bg-raised">
                    <span className="font-semibold">{stock.ticker}</span><Change value={stock.quote.changePct} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function Hero() {
  const { data, bySymbol } = useMarket();
  const { openSearch } = useOutletContext();
  const members = useMemo(() => data?.stocks.filter((s) => s.inNifty50) ?? [], [data]);
  const opening = useViewTransitionState("/market");
  const screen = { data, members, bySymbol };
  return (
    <section aria-labelledby="hero" className={HERO.section}>
      <div className={HERO.row}>
        <div className={HERO.copy}>
          <h1 id="hero" className={HERO.heading}>{HERO.title}</h1>
          <p className={HERO.lead}>{HERO.text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/market" viewTransition className="button button-primary min-h-13 px-6 text-lg">Open today’s market<ArrowRight size={20} aria-hidden="true" /></Link>
            <button type="button" onClick={openSearch} className="button button-quiet min-h-13 px-6 text-lg"><Search size={20} aria-hidden="true" />Find a stock</button>
          </div>
        </div>
      </div>
      <Link to="/market" viewTransition aria-label="Today’s market map" className="stage group" data-testid="devices">
        <Laptop className="device-laptop" screenName={opening ? "market" : undefined}><MarketScreen {...screen} /></Laptop>
        <Phone className="device-phone"><MarketScreen {...screen} phone /></Phone>
      </Link>
      <Movers members={members} lastDate={data?.lastDate} />
    </section>
  );
}

function Feature({ id, color, title, text, to, action, image, phone }) {
  return (
    <section aria-labelledby={id} className="band on-brand" style={{ background: color }}>
      <div className="page relative flex flex-1 items-center max-md:pt-14">
        <div className="relative z-1 md:w-[31vw] md:max-w-[29rem]">
          <h2 id={id} className="text-[clamp(2.4rem,4.2vw,4.4rem)] leading-none font-extrabold">{title}</h2>
          <p className="mt-6 text-lg leading-snug font-medium md:text-xl">{text}</p>
          <Link to={to} viewTransition className="button button-primary mt-8 min-h-13 px-6 text-lg">{action}</Link>
        </div>
      </div>
      <div className="stage" aria-hidden="true">
        <Laptop src={image} className={`device-laptop ${phone ? "" : "device-alone"}`} />
        {phone && <Phone src={phone} className="device-phone" />}
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <Story />
      <div className="mt-24">{FEATURES.map((feature) => <Feature key={feature.id} {...feature} />)}</div>

      <section className="page mt-28 grid gap-x-16 gap-y-6 lg:grid-cols-[1fr_2fr]" aria-labelledby="faq">
        <h2 id="faq" className="text-[clamp(2.1rem,3.6vw,3.4rem)]">Good to know</h2>
        <div>
          {FAQ.map(([question, answer]) => (
            <details key={question} className="border-b border-line py-1">
              <summary className="py-4 text-xl font-semibold">{question}</summary>
              <p className="max-w-prose pb-5 text-lg text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="on-brand mt-28 -mb-20 bg-ground text-text" aria-labelledby="start">
        <div className="page flex flex-wrap items-end justify-between gap-8 py-20 md:py-28">
          <div>
            <h2 id="start" className="max-w-[16ch] text-[clamp(2.6rem,5.6vw,5.6rem)] leading-none font-extrabold">Start with today’s market</h2>
            <p className="mt-5 text-xl font-medium">No account, no ads, no cost.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/market" viewTransition className="button button-primary min-h-13 px-6 text-lg">Open today’s market<ArrowRight size={20} aria-hidden="true" /></Link>
            <a href="https://github.com/Punosie/DhanMantri" className="button button-quiet min-h-13 px-6 text-lg">See the code on GitHub</a>
          </div>
        </div>
      </section>
    </>
  );
}
