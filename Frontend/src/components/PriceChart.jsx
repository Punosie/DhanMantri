import { AreaChart, ChartCandlestick, ChartLine, SlidersHorizontal } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { INDICATORS, priceOption } from "../lib/chartOptions";
import { RANGES, rangeStart } from "../lib/finance";
import { percent } from "../lib/format";
import { PALETTE, useTheme } from "../lib/theme";
import { Segmented } from "./ui";

const EChart = lazy(() => import("./EChart"));

const TYPES = [
  { id: "area", name: "Area chart", icon: AreaChart },
  { id: "line", name: "Line chart", icon: ChartLine },
  { id: "candles", name: "Candlestick chart", icon: ChartCandlestick },
];

const SETTINGS_KEY = "dm:chart";
const DEFAULTS = { range: "1y", type: "area", indicators: [] };

const readSettings = () => {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
    const valid = RANGES.some((r) => r.id === saved.range) && TYPES.some((t) => t.id === saved.type) && Array.isArray(saved.indicators);
    return valid ? saved : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
};

const isNarrow = () => window.innerWidth < 640;

/** The whole history is already loaded, so changing range, type or indicators needs no request. */
export default function PriceChart({ stock, history }) {
  const theme = useTheme();
  const [settings, setSettings] = useState(readSettings);
  const { range, type, indicators } = settings;
  const change = (patch) => setSettings((s) => ({ ...s, ...patch }));

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // storage unavailable
    }
  }, [settings]);

  const panes = indicators.filter((id) => id === "rsi" || id === "macd").length;
  const height = (isNarrow() ? 400 : 540) + panes * 124;
  const option = useMemo(() => history && priceOption({
    history, currency: stock.type === "index" ? undefined : stock.currency, type, indicators, height,
    narrow: isNarrow(), palette: { ...PALETTE[theme], brandLine: theme === "dark" ? "#f5a81c" : "#b87400" },
  }), [history, stock, type, indicators, height, theme]);

  const start = history ? rangeStart(history.t, range) : 0;
  const zoom = useMemo(() => (history ? [start, history.t.length - 1] : undefined), [history, start]);
  const rangeName = RANGES.find((r) => r.id === range).name.toLowerCase();
  const total = history && (history.c.at(-1) / history.c[start] - 1) * 100;

  return (
    <section aria-label="Price chart">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Time range" options={RANGES} value={range} onChange={(id) => change({ range: id })} />
        <Segmented label="Chart type" options={TYPES} value={type} onChange={(id) => change({ type: id })} />
        <button type="button" popoverTarget="indicators" className="button button-quiet [anchor-name:--indicators]">
          <SlidersHorizontal size={18} aria-hidden="true" />Indicators{indicators.length > 0 && ` (${indicators.length})`}
        </button>
        <fieldset id="indicators" popover="auto" className="m-0 w-64 rounded-2xl bg-raised p-3 text-text shadow-2xl [inset:auto] [left:anchor(left)] [position-anchor:--indicators] [position-try-fallbacks:flip-inline] [top:calc(anchor(bottom)+0.5rem)]">
          <legend className="sr-only">Indicators</legend>
          {INDICATORS.map(({ id, name }) => (
            <label key={id} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-line">
              <input
                type="checkbox"
                className="size-4 accent-(--brand)"
                checked={indicators.includes(id)}
                onChange={(event) => change({ indicators: event.target.checked ? [...indicators, id] : indicators.filter((x) => x !== id) })}
              />
              {name}
            </label>
          ))}
        </fieldset>
        {total != null && <p className="ml-auto text-muted" data-testid="range-change"><span className="font-semibold text-text">{percent(total)}</span> price change, {rangeName}</p>}
      </div>
      <div className="mt-4" style={{ height }} data-testid="price-chart">
        {option ? (
          <Suspense fallback={<div className="skeleton h-full" />}>
            <EChart option={option} zoom={zoom} label={`${stock.name} price, ${rangeName}: ${percent(total)}`} className="h-full" />
          </Suspense>
        ) : <div className="skeleton h-full" role="status" aria-label="Loading the chart" />}
      </div>
    </section>
  );
}
