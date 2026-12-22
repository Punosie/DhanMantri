// Renders the product images for the home page and the README from the running app:
// node scripts/product.mjs [url]
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:4317";
const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const OUT = file("../../docs/assets/");
const SITE_IMAGES = file("../public/product/");
await Promise.all([OUT, SITE_IMAGES].map((folder) => mkdir(folder, { recursive: true })));
const font = (await readFile(file("../public/fonts/anek-latin.woff2"))).toString("base64");

// A made-up practice portfolio
const DATA = {
  watchlist: ["TCS.NS", "TITAN.NS", "ITC.NS"],
  trades: [
    { id: "1", symbol: "BHARTIARTL.NS", date: "2023-01-10", quantity: 40, price: 764.6 },
    { id: "2", symbol: "ICICIBANK.NS", date: "2023-06-12", quantity: 35, price: 934.8 },
    { id: "3", symbol: "SUNPHARMA.NS", date: "2024-02-05", quantity: 20, price: 1451.2 },
  ],
};

const browser = await chromium.launch();

const capture = async ({ path, theme = "dark", size = [1440, 900], wait, act, save }) => {
  const mobile = size[0] < 600;
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: mobile ? 2 : 1.5, reducedMotion: "reduce" });
  await context.addInitScript(([t, data]) => {
    localStorage.setItem("dm:theme", t);
    if (!localStorage.getItem("dm:user")) localStorage.setItem("dm:user", JSON.stringify(data));
  }, [theme, DATA]);
  const page = await context.newPage();
  await page.goto(BASE + path);
  await page.locator(wait).first().waitFor({ timeout: 60_000 });
  await act?.(page);
  await page.waitForTimeout(1500);
  const png = await page.screenshot();
  // The home page shows these in its laptops and phones
  if (save) await sharp(png).resize(mobile ? 780 : 1440).webp({ quality: 84 }).toFile(`${SITE_IMAGES}${save}.webp`);
  const image = png.toString("base64");
  await context.close();
  return `data:image/png;base64,${image}`;
};

const MAP = '[data-testid="heatmap"] a';
const CHART = '[data-testid="price-chart"] canvas';
const [market, stock, stockPhone, compare, portfolio, light] = await Promise.all([
  capture({ path: "/market", wait: MAP }),
  capture({ path: "/stocks/bhartiartl", save: "stock", wait: CHART, act: async (page) => { await page.getByRole("radio", { name: "5 years" }).check(); } }),
  capture({ path: "/stocks/titan", save: "stock-phone", wait: CHART, size: [390, 844], theme: "light" }),
  capture({ path: "/compare?s=tcs,icicibank,titan,nifty-50&range=5y", save: "compare", wait: '[data-testid="compare-chart"] canvas' }),
  capture({ path: "/portfolio", save: "portfolio", wait: '[data-testid="portfolio-value"]' }),
  capture({ path: "/market", wait: MAP, theme: "light" }),
]);

const CSS = `
  @font-face { font-family: Anek; src: url(data:font/woff2;base64,${font}); font-weight: 100 800; font-stretch: 75% 125%; }
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; overflow: hidden; background: #f5a81c; color: #141019; font-family: Anek; }
  h1 { font: 800 92px/0.98 Anek; font-stretch: 122%; letter-spacing: -0.02em; }
  h2 { font: 800 54px/1.02 Anek; font-stretch: 120%; letter-spacing: -0.02em; text-wrap: balance; }
  p { font-size: 27px; line-height: 1.35; font-weight: 500; }
  .laptop { position: absolute; }
  .laptop img { display: block; width: 100%; border: 14px solid #0c0910; border-radius: 22px 22px 0 0; }
  .laptop::after { content: ""; display: block; height: 22px; margin: 0 -7%; background: #2a2333; border-radius: 3px 3px 22px 22px; }
  .phone { position: absolute; padding: 10px; background: #0c0910; border-radius: 46px; box-shadow: 0 24px 60px rgb(20 16 25 / 0.35); }
  .phone img { display: block; width: 100%; border-radius: 36px; }
`;

const scene = async (name, [width, height], html, background) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>${CSS} body { width: ${width}px; height: ${height}px; ${background ? `background: ${background};` : ""} }</style>${html}`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await sharp(await page.screenshot()).webp({ quality: 88 }).toFile(`${OUT}${name}.webp`);
  await page.close();
};

const laptop = (src, style) => `<div class="laptop" style="${style}"><img src="${src}"></div>`;
const phone = (src, style) => `<div class="phone" style="${style}"><img src="${src}"></div>`;

// The README opens with the home page itself
const home = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.25, reducedMotion: "reduce" });
await home.goto(BASE);
await home.locator(".device-phone .tile").first().waitFor();
await home.waitForTimeout(1500);
await sharp(await home.screenshot()).webp({ quality: 88 }).toFile(`${OUT}hero.webp`);
await home.close();

await scene("stock", [1500, 860], `
  <h2 style="position:absolute;left:70px;top:70px;width:470px">Every stock, back to 2000</h2>
  <p style="position:absolute;left:70px;top:350px;width:360px">Candles, moving averages, RSI, MACD and Bollinger bands. Changing the range is instant.</p>
  ${laptop(stock, "left:560px;top:90px;width:1060px")}
  ${phone(stockPhone, "left:440px;top:350px;width:225px")}`, "#1faf9c");

await scene("compare", [1500, 860], `
  <h2 style="position:absolute;left:70px;top:70px;width:470px">Who really grew most?</h2>
  <p style="position:absolute;left:70px;top:350px;width:370px">Up to four stocks from the same starting day, dividends included. Share the link to share the chart.</p>
  ${laptop(compare, "left:520px;top:90px;width:1060px")}`, "#d9a7ff");

await scene("portfolio", [1500, 860], `
  <h2 style="position:absolute;left:70px;top:70px;width:470px">Practise with no real money</h2>
  <p style="position:absolute;left:70px;top:350px;width:370px">Buy at any past closing price, then see whether you beat the NIFTY 50.</p>
  ${laptop(portfolio, "left:520px;top:90px;width:1060px")}`, "#ff8fb3");

await scene("themes", [1500, 860], `
  ${laptop(market, "left:-420px;top:150px;width:1080px")}
  ${laptop(light, "left:840px;top:150px;width:1080px")}`, "#c9c2d4");

// A short clip: tiles light up, the period changes, and the story grows with the scroll
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const mapReady = page.locator(".device-laptop .tile").first();
await page.goto(BASE);
await mapReady.waitFor();
await page.reload();
const frames = [];
const shoot = async (count) => {
  for (let i = 0; i < count; i += 1) frames.push(await sharp(await page.screenshot()).resize(960).png().toBuffer());
};
await mapReady.waitFor();
await shoot(14);
await page.getByRole("link", { name: "Open today’s market" }).first().click();
await page.locator(MAP).first().waitFor();
await shoot(12);
await page.getByRole("radio", { name: "Year" }).check();
await shoot(10);
await page.goBack();
await mapReady.waitFor();
const top = await page.evaluate(() => document.getElementById("story").closest("section").offsetTop);
const length = await page.evaluate(() => document.getElementById("story").closest("section").offsetHeight - window.innerHeight);
await page.evaluate((y) => window.scrollTo(0, y), top);
await page.waitForTimeout(1200);
for (let i = 0; i <= 28; i += 1) {
  await page.evaluate((y) => window.scrollTo(0, y), top + (length * 0.9 * i) / 28);
  await page.waitForTimeout(40);
  await shoot(1);
}
await shoot(8);
await sharp(frames, { join: { animated: true } }).webp({ quality: 86, delay: frames.map(() => 110), loop: 0 }).toFile(`${OUT}tour.webp`);
await browser.close();
