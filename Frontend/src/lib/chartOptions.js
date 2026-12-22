import { bollinger, macd, rsi, sma } from "./finance";
import { day, decimal, month, percent, price } from "./format";

export const INDICATORS = [
  { id: "sma50", name: "50-day average", series: 0 },
  { id: "sma200", name: "200-day average", series: 1 },
  { id: "bands", name: "Bollinger bands", series: 2 },
  { id: "rsi", name: "RSI (momentum)" },
  { id: "macd", name: "MACD (trend)" },
];

const FONT = '"Anek Latin", system-ui, sans-serif';
const PANE = 90;
const PANE_GAP = 34;

const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const row = (name, value, color) => `<div style="display:flex;justify-content:space-between;gap:1.5rem"><span>${color ? `<span style="display:inline-block;width:.7em;height:.7em;border-radius:3px;margin-right:.5em;background:${color}"></span>` : ""}${escape(name)}</span><b>${value}</b></div>`;

const base = (palette) => ({
  animation: false,
  textStyle: { fontFamily: FONT, color: palette.muted },
  tooltip: {
    trigger: "axis",
    backgroundColor: palette.raised,
    borderWidth: 0,
    padding: [10, 14],
    textStyle: { fontFamily: FONT, color: palette.text, fontSize: 14 },
    axisPointer: { type: "line", lineStyle: { color: palette.muted, type: "solid" } },
  },
});

const line = (data, color, extra) => ({ type: "line", data, showSymbol: false, sampling: "lttb", color, lineStyle: { width: 2, color }, emphasis: { disabled: true }, ...extra });

/** Price chart with volume and any chosen indicators, each measure in its own pane. */
export const priceOption = ({ history, currency, type, indicators, palette, height, narrow }) => {
  const { t, o, h, l, c, v } = history;
  const on = (id) => indicators.includes(id);
  const tones = { up: palette.gain, down: palette.loss };
  const hasVolume = v.some(Boolean);

  const panes = [];
  if (hasVolume) panes.push("volume");
  if (on("rsi")) panes.push("rsi");
  if (on("macd")) panes.push("macd");
  const side = { left: 8, right: narrow ? 56 : 72 };
  const below = panes.length * (PANE + PANE_GAP) + 28;
  const top = height - below;
  const grid = [{ ...side, top: 12, height: top - 12 },
    ...panes.map((_, i) => ({ ...side, top: top + PANE_GAP + i * (PANE + PANE_GAP), height: PANE }))];

  const xAxis = grid.map((_, i) => ({
    type: "category",
    data: t,
    gridIndex: i,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { show: i === grid.length - 1, color: palette.muted, hideOverlap: true, formatter: month },
    splitLine: { show: false },
  }));
  const yAxis = [
    { scale: true, position: "right", splitNumber: 5, axisLabel: { color: palette.muted, formatter: (x) => decimal(x, x < 10 ? 2 : 0) }, splitLine: { lineStyle: { color: palette.line, opacity: 0.6 } } },
    ...panes.map((pane, i) => ({
      gridIndex: i + 1,
      position: "right",
      scale: pane === "macd",
      ...(pane === "rsi" && { min: 0, max: 100, interval: 50 }),
      splitNumber: 2,
      axisLabel: { show: pane !== "volume", color: palette.muted },
      splitLine: { show: false },
      name: { volume: "Volume", rsi: "RSI", macd: "MACD" }[pane],
      nameLocation: "end",
      nameTextStyle: { color: palette.muted, align: "right" },
      nameGap: 8,
    })),
  ];
  const at = (pane) => { const i = panes.indexOf(pane) + 1; return { xAxisIndex: i, yAxisIndex: i }; };

  const main = palette.series[0];
  const series = [type === "candles"
    ? { type: "candlestick", data: t.map((_, i) => [o[i], c[i], l[i], h[i]]), itemStyle: { color: tones.up, borderColor: tones.up, color0: tones.down, borderColor0: tones.down }, large: true }
    : line(c, type === "area" || !indicators.length ? palette.brandLine : palette.text, type === "area" && { areaStyle: { opacity: 0.16 } })];

  const extras = [];
  const overlay = (name, data, color) => { series.push(line(data, color, { lineStyle: { width: 1.5, color } })); extras.push([name, data, color]); };
  if (on("sma50")) overlay("50-day average", sma(c, 50), type === "area" ? palette.series[3] : main);
  if (on("sma200")) overlay("200-day average", sma(c, 200), palette.series[1]);
  if (on("bands")) {
    const { upper, lower } = bollinger(c);
    overlay("Upper band", upper, palette.series[2]);
    overlay("Lower band", lower, palette.series[2]);
  }
  if (hasVolume) {
    series.push({ type: "bar", ...at("volume"), data: v, large: true, itemStyle: { color: palette.muted, opacity: 0.55 } });
  }
  if (on("rsi")) {
    const values = rsi(c);
    series.push(line(values, palette.series[1], { ...at("rsi"), markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: palette.muted, type: "dashed", opacity: 0.6 }, data: [{ yAxis: 70 }, { yAxis: 30 }] } }));
    extras.push(["RSI", values, palette.series[1]]);
  }
  if (on("macd")) {
    const { line: fast, signal, histogram } = macd(c);
    series.push(
      { type: "bar", ...at("macd"), data: histogram, itemStyle: { color: ({ value }) => (value >= 0 ? tones.up : tones.down) } },
      line(fast, palette.series[1], at("macd")),
      line(signal, palette.series[2], at("macd")),
    );
    extras.push(["MACD", fast, palette.series[1]], ["Signal", signal, palette.series[2]]);
  }

  const shared = base(palette);
  return {
    ...shared,
    grid,
    xAxis,
    yAxis,
    series,
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    dataZoom: [{ type: "inside", xAxisIndex: grid.map((_, i) => i), minValueSpan: 10, zoomOnMouseWheel: "ctrl", moveOnMouseWheel: false, preventDefaultMouseMove: false }],
    tooltip: {
      ...shared.tooltip,
      formatter: ([{ dataIndex: i }]) => [
        `<div style="margin-bottom:4px">${day(t[i])}</div>`,
        ...(type === "candles" ? [row("Open", price(o[i], currency)), row("High", price(h[i], currency)), row("Low", price(l[i], currency))] : []),
        row("Close", price(c[i], currency)),
        ...(i ? [row("Day", percent((c[i] / c[i - 1] - 1) * 100))] : []),
        ...extras.filter(([, data]) => data[i] != null).map(([name, data, color]) => row(name, decimal(data[i]), color)),
      ].join(""),
    },
  };
};

/** Lines over the same dates, e.g. compared stocks or an investment's growth. */
export const linesOption = ({ days, lines, palette, format, zero = false, area = false }) => {
  const shared = base(palette);
  return {
    ...shared,
    // The lines draw themselves from left to right
    animation: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    animationDuration: 900,
    animationEasing: "cubicOut",
    grid: { left: 8, right: 8, top: 16, bottom: 8, outerBoundsMode: "same", outerBoundsContain: "axisLabel" },
    xAxis: { type: "category", data: days, boundaryGap: false, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: palette.muted, hideOverlap: true, formatter: month } },
    yAxis: { type: "value", position: "right", scale: !zero, splitNumber: 4, axisLabel: { color: palette.muted, formatter: format }, splitLine: { lineStyle: { color: palette.line, opacity: 0.6 } } },
    series: lines.map(({ data, color, step }) => line(data, color, { ...(step && { step: "end" }), ...(area && !step && { areaStyle: { opacity: 0.16 } }) })),
    tooltip: {
      ...shared.tooltip,
      formatter: (points) => `<div style="margin-bottom:4px">${day(days[points[0].dataIndex])}</div>${lines.map(({ name, data, color }) => row(name, format(data[points[0].dataIndex]), color)).join("")}`,
    },
  };
};
