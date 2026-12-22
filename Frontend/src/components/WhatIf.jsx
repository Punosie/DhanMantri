import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { linesOption } from "../lib/chartOptions";
import { addMonths, invest } from "../lib/finance";
import { day, decimal, money } from "../lib/format";
import { PALETTE, useTheme } from "../lib/theme";

const EChart = lazy(() => import("./EChart"));

const inline = "mx-1.5 inline-block h-[1.7em] rounded-lg border-b-3 border-brand bg-raised px-3 align-middle leading-none font-semibold";

/** A sentence you can edit, answered by the stock's own history. */
export default function WhatIf({ stock, history }) {
  const theme = useTheme();
  const first = history.t[0];
  const latest = addMonths(history.t.at(-1), -1);
  const tenYears = addMonths(history.t.at(-1), -120);
  const [mode, setMode] = useState("monthly");
  const [amount, setAmount] = useState(stock.currency === "USD" ? "100" : "5000");
  const [from, setFrom] = useState(tenYears > first ? tenYears : first);

  const input = useDeferredValue(useMemo(() => ({ mode, amount: Number(amount), from }), [mode, amount, from]));
  const valid = input.amount > 0 && input.amount <= 1e9 && input.from >= first && input.from <= latest;
  const result = useMemo(() => (valid ? invest(history, input) : null), [history, input, valid]);

  const option = useMemo(() => {
    if (!result) return null;
    const palette = PALETTE[theme];
    return linesOption({
      days: result.path.map((p) => p.day),
      zero: true,
      area: true,
      palette,
      format: (value) => money(value, stock.currency),
      lines: [
        { name: "Worth", data: result.path.map((p) => p.value), color: theme === "dark" ? "#f5a81c" : "#b87400" },
        { name: "Put in", data: result.path.map((p) => p.invested), color: palette.muted, step: true },
      ],
    });
  }, [result, theme, stock.currency]);

  // The section appears after the history has loaded, too late for the browser's own jump
  const section = useRef(null);
  useEffect(() => {
    if (window.location.hash === "#what-if") section.current.scrollIntoView();
  }, []);

  const gain = result && result.value - result.invested;

  return (
    <section ref={section} aria-labelledby="what-if" className="scroll-mt-8">
      <h2 id="what-if" className="text-3xl md:text-4xl">What if you had invested?</h2>
      <p className="mt-6 max-w-6xl text-2xl leading-[1.9] md:text-3xl md:leading-[1.8]">
        If you had put {stock.currency === "USD" ? "$" : "₹"}
        <input aria-label="Amount" type="number" inputMode="numeric" min="1" max="1000000000" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inline} w-[5.5em]`} />
        into {stock.name}
        <select aria-label="How often" value={mode} onChange={(e) => setMode(e.target.value)} className={inline}>
          <option value="monthly">every month (SIP)</option>
          <option value="once">once</option>
        </select>
        {mode === "monthly" ? "since" : "on"}
        <input aria-label="Start date" type="date" min={first} max={latest} value={from} onChange={(e) => setFrom(e.target.value)} className={inline} />
      </p>

      {result ? (
        <div className="mt-8 grid items-end gap-x-14 gap-y-8 lg:grid-cols-[minmax(17rem,1fr)_2fr]" aria-live="polite">
          <div>
            <p className="text-muted">It would be worth</p>
            <p className="text-[clamp(2.6rem,6vw,4.5rem)] leading-none font-bold [font-stretch:112%]" data-testid="what-if-value">{money(result.value, stock.currency)}</p>
            <p className="mt-4 text-lg">
              You would have put in {money(result.invested, stock.currency)} and {gain >= 0 ? "gained" : "lost"} <strong className={gain >= 0 ? "text-gain" : "text-loss"}>{money(Math.abs(gain), stock.currency)}</strong>.
              {result.yearly != null && ` That is ${decimal(result.yearly, 1)}% a year.`}
            </p>
            <p className="mt-3 text-sm text-muted">Buys on trading days from {day(result.start)}. Dividends reinvested; taxes and fees not included.</p>
          </div>
          <Suspense fallback={<div className="skeleton h-72" />}>
            <EChart option={option} className="h-72" label={`Growth from ${money(result.invested, stock.currency)} put in to ${money(result.value, stock.currency)}`} />
          </Suspense>
        </div>
      ) : (
        <p role="alert" className="mt-6 text-lg">Enter an amount above zero and a date from {day(first)} to {day(latest)}.</p>
      )}
    </section>
  );
}
