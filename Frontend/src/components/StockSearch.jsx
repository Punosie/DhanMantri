import { Search } from "lucide-react";
import { useId, useState } from "react";
import { catalog, search } from "../lib/catalog";
import { useMarket } from "../lib/queries";
import { Change } from "./ui";

/** Keyboard-friendly stock picker used by search, compare and the portfolio. */
export default function StockSearch({ onPick, list = catalog, placeholder = "Search by company, ticker or sector" }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const { bySymbol } = useMarket();
  const id = useId();
  const results = search(query, list);
  const optionId = (i) => `${id}-${i}`;

  const move = (to) => {
    const next = (to + results.length) % results.length;
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event) => {
    if (!results.length) return;
    if (event.key === "ArrowDown") move(active + 1);
    else if (event.key === "ArrowUp") move(active - 1);
    else if (event.key === "Enter") onPick(results[active]);
    else return;
    event.preventDefault();
  };

  return (
    <div>
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search size={20} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={results.length ? optionId(active) : undefined}
          aria-label="Search stocks"
          autoComplete="off"
          spellCheck="false"
          placeholder={placeholder}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          className="h-16 w-full bg-transparent text-lg outline-none placeholder:text-muted"
        />
      </div>
      <ul id={`${id}-list`} role="listbox" aria-label="Stocks" className="max-h-[min(26rem,60vh)] overflow-y-auto p-2">
        {results.map((stock, i) => (
          <li
            key={stock.symbol}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            onPointerMove={() => i !== active && setActive(i)}
            onClick={() => onPick(stock)}
            className="flex items-center justify-between gap-4 rounded-xl px-3 py-2 aria-selected:bg-line"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">{stock.name}</span>
              <span className="block truncate text-sm text-muted">{stock.type === "index" ? "Index" : `${stock.ticker}, ${stock.sector}`}</span>
            </span>
            {bySymbol.has(stock.symbol) && <Change value={bySymbol.get(stock.symbol).quote.changePct} />}
          </li>
        ))}
      </ul>
      {!results.length && <p className="px-5 pb-6 text-muted">No stock matches “{query}”. Try a ticker such as TCS, or a sector such as Power.</p>}
    </div>
  );
}
