import { INDEX } from "../lib/catalog";
import { day, decimal } from "../lib/format";
import { headlineFor, PERIODS } from "../lib/market";
import Heatmap from "./Heatmap";
import Logo from "./Logo";
import { Change } from "./ui";

const [today] = PERIODS;

/** The market page as seen on a device: today's real map, for show only. */
export default function MarketScreen({ data, members, bySymbol, phone = false }) {
  const index = bySymbol.get(INDEX);
  return (
    <>
      <div className={`flex items-center gap-8 ${phone ? "px-5 pt-6 pb-4" : "px-10 py-5"}`}>
        <span className="flex items-center gap-2.5 text-xl font-bold [font-stretch:115%]"><Logo />DhanMantri</span>
        {!phone && <span className="flex gap-8 font-medium text-muted"><span className="text-text">Market</span><span>Screener</span><span>Compare</span><span>Portfolio</span></span>}
      </div>
      {data && (
        <>
          <div className={phone ? "px-5 pb-4" : "flex items-end justify-between px-10 pt-3 pb-6"}>
            <p className={`headline max-w-[20ch] ${phone ? "text-4xl" : "text-[4rem]"}`}>{headlineFor(today, members, data.lastDate)}</p>
            {index && (
              <p className={phone ? "mt-3" : ""}>
                <span className="block text-muted">NIFTY 50, {day(data.lastDate)}</span>
                <span className="flex items-baseline gap-3 text-3xl font-semibold">{decimal(index.quote.price)}<Change value={index.quote.changePct} className="text-xl" /></span>
              </p>
            )}
          </div>
          <Heatmap display stocks={members} changeOf={today.changeOf} full={today.full} className="min-h-0 flex-1" />
        </>
      )}
    </>
  );
}
