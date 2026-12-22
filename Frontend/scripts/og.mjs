// Renders the social preview images from the running app: node scripts/og.mjs [url]
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:4317";
const PAGES = [
  { name: "market", path: "/market", title: "The NIFTY 50 at a glance", part: '[data-testid="heatmap"]' },
  { name: "screener", path: "/screener", title: "Find stocks by value, dividend and return", part: "table" },
  { name: "compare", path: "/compare", title: "Compare stocks on one chart", part: '[data-testid="compare-chart"]' },
];

const browser = await chromium.launch();
const { mkdir, readFile } = await import("node:fs/promises");
const out = new URL("../public/og/", import.meta.url);
await mkdir(out, { recursive: true });
const logo = await readFile(new URL("../public/favicon.svg", import.meta.url), "utf8");
const font = (await readFile(new URL("../public/fonts/anek-latin.woff2", import.meta.url))).toString("base64");

for (const { name, path, title, part } of PAGES) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, reducedMotion: "reduce" });
  await page.goto(BASE + path);
  await page.locator(part).first().waitFor();
  await page.waitForTimeout(2500);
  const shot = (await page.locator(part).first().screenshot()).toString("base64");
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(`<style>
    @font-face { font-family: Anek; src: url(data:font/woff2;base64,${font}); font-weight: 100 800; font-stretch: 75% 125%; }
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #141019; color: #f5f0f7; font-family: Anek; }
    header { display: flex; align-items: center; gap: 16px; padding: 44px 56px 0; font: 700 34px Anek; font-stretch: 115%; }
    svg { width: 48px; height: 48px; }
    h1 { margin: 14px 56px 30px; font-size: 58px; line-height: 1.1; font-stretch: 118%; letter-spacing: -0.015em; }
    img { display: block; width: 1200px; }
  </style><header>${logo}DhanMantri</header><h1>${title}</h1><img src="data:image/png;base64,${shot}">`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  await sharp(await page.screenshot()).png({ palette: true, quality: 90 }).toFile(fileURLToPath(new URL(`${name}.png`, out)));
  await page.close();
}
// The home page is its own preview
const home = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
await home.goto(BASE);
// Only what still makes sense in a picture: no buttons or menus
await home.addStyleTag({ content: "header nav, header > :last-child, h1 ~ div, .stage + .screen { display: none !important; } .stage { bottom: 0 !important; }" });
await home.locator(".device-phone .tile").first().waitFor();
await home.waitForTimeout(1500);
await sharp(await home.screenshot()).png({ palette: true, quality: 90 }).toFile(fileURLToPath(new URL("home.png", out)));
await browser.close();
