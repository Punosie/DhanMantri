import { useSyncExternalStore } from "react";

const listeners = new Set();
const get = () => document.documentElement.dataset.theme ?? "dark";

// index.html sets the first theme before anything is painted
export const toggleTheme = () => {
  const next = get() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("dm:theme", next);
  } catch {
    // storage unavailable
  }
  listeners.forEach((l) => l());
};

export const useTheme = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, get);

// The same values as the CSS tokens, for the canvas charts and heatmap tiles
export const PALETTE = {
  dark: {
    ground: "#141019", raised: "#1e1825", line: "#352c3e", text: "#f5f0f7", muted: "#aa9fb3",
    gain: "#1faf9c", loss: "#cb2a66", flat: "#372e40",
    series: ["#c98500", "#3987e5", "#d95926", "#199e70"],
  },
  light: {
    ground: "#f6f3f8", raised: "#ffffff", line: "#ddd5e3", text: "#1c1424", muted: "#665b70",
    gain: "#12968a", loss: "#a81550", flat: "#b9afc1",
    series: ["#b87400", "#2a78d6", "#c9481a", "#0e8a5c"],
  },
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Tile colour for a change: grey at zero, full gain or loss colour at ±`full` percent. */
export const heat = (change, full, palette) => {
  const strength = Math.min(Math.abs(change ?? 0) / full, 1) ** 0.6;
  const from = channels(palette.flat);
  const to = channels(change >= 0 ? palette.gain : palette.loss);
  const rgb = from.map((v, i) => Math.round(v + (to[i] - v) * strength));
  const l = luminance(rgb);
  // Whichever text colour has the higher contrast
  const dark = (l + 0.05) / 0.055 > 1.05 / (l + 0.05);
  return { background: `rgb(${rgb.join(" ")})`, color: dark ? "#0d0812" : "#ffffff" };
};
