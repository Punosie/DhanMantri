import { ArrowDownRight, ArrowUpRight, Minus, Star, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { bySymbol } from "../lib/catalog";
import { percent } from "../lib/format";
import { userData, useUserData } from "../lib/userData";

/** A percent change with sign and arrow, so it reads without colour. */
export function Change({ value, digits, className = "" }) {
  if (value == null) return <span className={`text-muted ${className}`}>–</span>;
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  const tone = value > 0 ? "text-gain" : value < 0 ? "text-loss" : "text-muted";
  return (
    <span className={`inline-flex items-baseline gap-0.5 font-semibold whitespace-nowrap ${tone} ${className}`}>
      <Icon size="1em" strokeWidth={2.5} aria-hidden="true" className="translate-y-[0.12em]" />
      {percent(value, digits)}
    </span>
  );
}

export function Spark({ values, className = "h-9 w-24" }) {
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values.map((v, i) => `${((i / (values.length - 1)) * 100).toFixed(1)},${(29 - ((v - low) / span) * 26).toFixed(1)}`).join(" ");
  const tone = values.at(-1) >= values[0] ? "text-gain" : "text-loss";
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className={`${tone} ${className}`}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** One choice out of a few, as radio buttons. */
export function Segmented({ label, options, value, onChange }) {
  const name = useId();
  return (
    <fieldset className="flex w-fit rounded-full bg-raised p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.id}
          className="relative flex min-h-9 min-w-10 cursor-pointer items-center justify-center rounded-full px-3 font-medium text-muted transition-colors hover:text-text has-checked:bg-text has-checked:text-ground has-focus-visible:outline-3 has-focus-visible:outline-brand-text"
        >
          <input
            type="radio"
            name={name}
            className="absolute inset-0 cursor-pointer appearance-none outline-none"
            checked={option.id === value}
            onChange={() => onChange(option.id)}
            aria-label={option.name ?? option.label}
          />
          {option.icon ? <option.icon size={18} aria-hidden="true" /> : option.label}
        </label>
      ))}
    </fieldset>
  );
}

export function StarButton({ symbol, className = "", showLabel = false }) {
  const { watchlist } = useUserData();
  const on = watchlist.includes(symbol);
  const { name } = bySymbol.get(symbol);
  return (
    <button
      type="button"
      onClick={() => userData.toggleWatch(symbol)}
      aria-pressed={on}
      aria-label={showLabel ? undefined : `Watch ${name}`}
      className={showLabel ? `button button-quiet ${className}` : `grid size-11 place-items-center rounded-full hover:bg-raised ${className}`}
    >
      <Star size={20} aria-hidden="true" className={on ? "fill-brand text-brand" : "text-muted"} />
      {showLabel && (on ? "Watching" : "Watch")}
    </button>
  );
}

/** Native modal dialog; closes with Escape or a click outside. */
export function Dialog({ title, onClose, children, className = "", bare = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
      className={`surface m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl bg-raised p-0 text-text ${className}`}
    >
      {bare ? children : (
        <div className="p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 className="text-2xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full hover:bg-line"><X size={20} aria-hidden="true" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function LoadError({ what, onRetry }) {
  return (
    <div role="alert" className="rounded-2xl bg-raised p-8">
      <p className="text-lg font-semibold">{what} could not be loaded</p>
      <p className="mt-1 text-muted">The data server is not responding. It may be restarting, which takes about a minute.</p>
      <button type="button" className="button button-primary mt-5" onClick={onRetry}>Try again</button>
    </div>
  );
}
