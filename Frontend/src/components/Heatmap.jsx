import { useEffect, useMemo, useState } from "react";
import { Link, useViewTransitionState } from "react-router";
import { percent, price } from "../lib/format";
import { prefetchStock } from "../lib/queries";
import { heat, PALETTE, useTheme } from "../lib/theme";
import { squarify } from "../lib/treemap";
import { useSize } from "../lib/useSize";

const GAP = 2;
const SECTOR_LABEL = 22;

const layout = (stocks, { width, height }) => {
  const sectors = new Map();
  // A company whose value is unknown is drawn small rather than left out
  const smallest = Math.min(...stocks.map((stock) => stock.stats?.marketCap || Infinity));
  for (const stock of stocks) {
    const weight = stock.stats?.marketCap || (Number.isFinite(smallest) ? smallest : 1);
    const sector = sectors.get(stock.sector) ?? { name: stock.sector, weight: 0, stocks: [] };
    // A gentle root keeps small companies readable without losing the order
    const eased = weight ** 0.8;
    sector.weight += eased;
    sector.stocks.push({ stock, weight: eased });
    sectors.set(stock.sector, sector);
  }
  return squarify([...sectors.values()], { x: 0, y: 0, w: width, h: height }).map(({ item, ...box }) => {
    const labelled = box.w > 90 && box.h > 70;
    const top = labelled ? SECTOR_LABEL : 0;
    return { ...box, name: item.name, labelled, tiles: squarify(item.stocks, { x: box.x, y: box.y + top, w: box.w, h: box.h - top }) };
  });
};

/** Type that fills its tile: the font's width axis stretches short names and narrows long ones. */
const fit = (text, w, h, withChange) => {
  // Width of the text in ems at normal stretch, by letter shape
  const ems = [...text].reduce((sum, c) => sum + ("MW&".includes(c) ? 0.9 : "IJ-".includes(c) ? 0.36 : 0.62), 0);
  const room = w * 0.86;
  const size = Math.min(h * (withChange ? 0.36 : 0.5), room / (ems * 0.8), 76);
  const stretch = Math.round(Math.min(Math.max((room / (ems * size)) * 100, 75), 125));
  return { fontSize: size, fontStretch: `${stretch}%` };
};

function Tile({ stock, x, y, w, h, change, label, order, awake, colors, onTrack, display }) {
  const path = `/stocks/${stock.slug}`;
  const opening = useViewTransitionState(path);
  const showChange = h > 46 && w > 52;
  const type = fit(stock.ticker, w, h, showChange);
  const className = `tile absolute flex flex-col items-center justify-center overflow-hidden leading-none ${awake ? "" : "tile-wake"}`;
  const style = { left: x, top: y, width: w - GAP, height: h - GAP, "--order": order, ...colors };
  const face = (
    <>
      {type.fontSize >= 8 && <span className="font-bold whitespace-nowrap" style={type}>{stock.ticker}</span>}
      {showChange && <span className="mt-[0.35em] font-medium" style={{ fontSize: Math.min(Math.max(type.fontSize * 0.42, 12), 24) }}>{percent(change)}</span>}
    </>
  );
  if (display) return <div className={className} style={style}>{face}</div>;
  return (
    <Link
      to={path}
      viewTransition
      aria-label={`${stock.name}, ${percent(change)} ${label}`}
      onPointerEnter={() => prefetchStock(stock.symbol)}
      onFocus={() => prefetchStock(stock.symbol)}
      onPointerMove={(event) => onTrack(event, stock)}
      className={className}
      style={{ ...style, viewTransitionName: opening ? "stock" : undefined }}
    >
      {face}
    </Link>
  );
}

const FULL_PAGE = "h-[max(34rem,calc(100dvh-19rem))] max-md:h-[44rem]";

/** `display` draws the map as a picture on a device: always dark, nothing to click or read out. */
export default function Heatmap({ stocks, changeOf, full, label, className = FULL_PAGE, display = false }) {
  const [ref, size] = useSize();
  const chosen = useTheme();
  const theme = display ? "dark" : chosen;
  const [hover, setHover] = useState(null);
  const [awake, setAwake] = useState(false);
  const sectors = useMemo(() => (size?.width ? layout(stocks, size) : []), [stocks, size]);
  const order = useMemo(() => {
    const bySize = sectors.flatMap((s) => s.tiles).sort((a, b) => b.w * b.h - a.w * a.h);
    return new Map(bySize.map((tile, i) => [tile.item.stock.symbol, i]));
  }, [sectors]);

  // The wake-up plays once; later colour changes just blend
  useEffect(() => {
    if (!sectors.length || awake) return undefined;
    const timer = setTimeout(() => setAwake(true), 1600);
    return () => clearTimeout(timer);
  }, [sectors.length, awake]);

  const [Group, Label] = display ? ["div", "p"] : ["section", "h2"];

  const track = (event, stock) => {
    if (event.pointerType === "touch") return;
    const box = ref.current.getBoundingClientRect();
    setHover({ stock, x: event.clientX - box.left, y: event.clientY - box.top });
  };

  return (
    <div ref={ref} data-testid={display ? undefined : "heatmap"} aria-hidden={display || undefined} className={`relative w-full ${className}`} onPointerLeave={() => setHover(null)}>
      {sectors.map((sector) => (
        <Group key={sector.name} aria-label={display ? undefined : sector.name}>
          {sector.labelled && (
            <Label className="absolute truncate px-1 text-sm font-medium tracking-normal text-muted [font-stretch:100%]" style={{ left: sector.x, top: sector.y + 2, width: sector.w - GAP, lineHeight: `${SECTOR_LABEL - 2}px` }}>
              {sector.name}
            </Label>
          )}
          {sector.tiles.map(({ item: { stock }, ...box }) => (
            <Tile
              key={stock.symbol}
              stock={stock}
              {...box}
              change={changeOf(stock)}
              label={label}
              order={order.get(stock.symbol)}
              awake={awake}
              colors={heat(changeOf(stock), full, PALETTE[theme])}
              onTrack={track}
              display={display}
            />
          ))}
        </Group>
      ))}
      {hover && (
        <div
          className="pointer-events-none absolute z-10 w-60 rounded-xl bg-raised p-4 shadow-2xl"
          style={{ left: Math.min(hover.x + 16, size.width - 250), top: Math.min(hover.y + 16, size.height - 110) }}
        >
          <p className="leading-tight font-semibold">{hover.stock.name}</p>
          <p className="mt-2 flex justify-between"><span>{price(hover.stock.quote.price, hover.stock.currency)}</span><span className="font-semibold">{percent(changeOf(hover.stock))}</span></p>
        </div>
      )}
    </div>
  );
}
