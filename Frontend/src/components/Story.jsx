import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { invest } from "../lib/finance";
import { money, month } from "../lib/format";
import { useIndexHistory } from "../lib/queries";

const MONTHLY = 5000;
const W = 1000;
const H = 420;

const CAPTIONS = [
  { from: "2008-01", to: "2009-03", text: "The 2008 crash takes 60% off the index in ten months." },
  { from: "2009-04", to: "2011-01", text: "The payments made at the bottom start to pay off." },
  { from: "2020-02", to: "2020-06", text: "Covid wipes out 38% in ten weeks." },
  { from: "2020-07", to: "2021-10", text: "The recovery takes less than a year." },
];

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Fraction of the section that has been scrolled through, 0 to 1. */
const useScrollProgress = (ref) => {
  const [progress, setProgress] = useState(() => (calm() ? 1 : 0));
  useEffect(() => {
    if (calm()) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = ref.current.getBoundingClientRect();
      const distance = box.height - window.innerHeight;
      // The last stretch holds the finished picture for a moment
      setProgress(Math.min(Math.max(-box.top / (distance * 0.85), 0), 1));
    };
    const onScroll = () => { frame ||= requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref]);
  return progress;
};

const useNearby = (ref) => {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "800px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return near;
};

/** A monthly investment in the NIFTY 50 that grows as the visitor scrolls through the years. */
export default function Story() {
  const ref = useRef(null);
  const progress = useScrollProgress(ref);
  const { data: history } = useIndexHistory(useNearby(ref));

  const chart = useMemo(() => {
    const result = history && invest(history, { from: history.t[0], amount: MONTHLY, mode: "monthly" });
    if (!result) return null;
    const { path } = result;
    const top = Math.max(...path.map((p) => p.value));
    const x = (i) => (i / (path.length - 1)) * W;
    const y = (value) => H - 4 - (value / top) * (H - 24);
    // One point a week is more than the screen can show
    const points = path.map((p, i) => [x(i), y(p.value), y(p.invested)]).filter((_, i) => i % 5 === 0 || i === path.length - 1);
    const draw = (k) => points.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[k].toFixed(1)}`).join("");
    return { path, x, y, value: draw(1), invested: draw(2) };
  }, [history]);

  const at = chart ? Math.round(progress * (chart.path.length - 1)) : 0;
  const now = chart?.path[at];
  const caption = now && CAPTIONS.find((c) => now.day >= c.from && now.day.slice(0, 7) <= c.to);
  const reach = chart ? chart.x(at) : 0;

  return (
    <section ref={ref} aria-labelledby="story" className="relative mt-24 h-[320vh] motion-reduce:h-auto">
      <div className="sticky top-0 flex h-dvh flex-col justify-center overflow-hidden max-md:pb-20 motion-reduce:static motion-reduce:h-auto">
        <div className="page">
          <h2 id="story" className="max-w-[20ch] text-[clamp(2.1rem,4.6vw,4rem)]">{money(MONTHLY)} a month in the NIFTY 50</h2>
          <div className="mt-6 flex min-h-32 flex-wrap items-end justify-between gap-x-10 gap-y-3" data-testid="story">
            <div>
              <p className="text-muted">{now ? month(now.day) : "Since 2007"}</p>
              <p className="text-[clamp(2.8rem,8vw,6.5rem)] leading-none font-bold [font-stretch:115%]">{now ? money(now.value) : "₹0"}</p>
            </div>
            <p className="max-w-sm text-lg md:text-right">
              {caption?.text ?? (progress >= 1 ? "Dividends would have added more. Fees and taxes would have taken some away." : "Keep scrolling to move through the years.")}
              {now && <span className="block text-muted">Put in so far: {money(now.invested)}</span>}
            </p>
          </div>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="mt-8 h-[42vh] w-full">
          <defs><clipPath id="story-reach"><rect width={reach} height={H} /></clipPath></defs>
          {chart && (
            <>
              <path d={chart.value} fill="none" stroke="var(--line)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              <g clipPath="url(#story-reach)">
                <path d={`${chart.value}V${H}H0Z`} fill="var(--brand)" opacity="0.18" />
                <path d={chart.invested} fill="none" stroke="var(--muted)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                <path d={chart.value} fill="none" stroke="var(--brand)" strokeWidth="3.500" vectorEffect="non-scaling-stroke" />
              </g>
              <path d={`M${reach} ${chart.y(now.value)}v.01`} stroke="var(--text)" strokeWidth="14" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </>
          )}
        </svg>
        <div className="page mt-6"><Link to="/stocks/nifty-50#what-if" viewTransition className="button button-primary">Try your own amount and date</Link></div>
      </div>
    </section>
  );
}
