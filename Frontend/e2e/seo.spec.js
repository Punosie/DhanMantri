import { expect, test } from "@playwright/test";
import { canvas, tiles } from "./fixtures";

test("every address in the sitemap is a complete page", async ({ request, baseURL }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  expect(urls.length).toBeGreaterThan(70);
  const titles = new Set();
  await Promise.all(urls.map(async (url) => {
    const response = await request.get(baseURL + new URL(url).pathname);
    const html = await response.text();
    expect(response.status(), url).toBe(200);
    expect(html, url).toContain(`<link rel="canonical" href="${url}" />`);
    expect(html, url).not.toContain("noindex");
    expect(html, url).toMatch(/<meta name="description" content="[^"]{50,}"/);
    expect(html, url).toContain('<meta name="keywords"');
    expect(html, url).toContain('<meta property="og:image"');
    expect(html.match(/<h1/g), url).toHaveLength(1);
    const data = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)[1]);
    expect(data["@graph"].length, url).toBeGreaterThan(0);
    titles.add(/<title>(.*?)<\/title>/.exec(html)[1]);
  }));
  expect(titles.size).toBe(urls.length);
});

test("unknown addresses are 404 and private pages are not indexed", async ({ request }) => {
  expect((await request.get("/no-such-page")).status()).toBe(404);
  expect((await request.get("/stocks/no-such-stock")).status()).toBe(404);
  expect(await (await request.get("/portfolio")).text()).toContain('content="noindex, follow"');
});

test("icons, social images and text files exist", async ({ request }) => {
  const manifest = await (await request.get("/site.webmanifest")).json();
  const files = ["/favicon.ico", "/favicon.svg", "/apple-touch-icon.png", "/robots.txt", "/llms.txt",
    "/og/home.png", "/og/market.png", "/og/screener.png", "/og/compare.png", ...manifest.icons.map((i) => i.src)];
  for (const file of files) {
    const response = await request.get(file);
    expect(response.status(), file).toBe(200);
    expect(response.headers()["content-type"], file).not.toContain("text/html");
  }
});

test("the app keeps title, canonical and description current", async ({ page }) => {
  await page.goto("/market");
  await tiles(page).first().click();
  await expect(page).toHaveTitle(/share price chart/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/stocks\/[a-z0-9-]+$/);
});

test("first load stays within budget", async ({ page }) => {
  let scriptBytes = 0;
  page.on("response", async (response) => {
    if (response.request().resourceType() === "script") scriptBytes += (await response.body()).length;
  });
  const started = Date.now();
  await page.goto("/");
  await expect(page.locator(".device-laptop .tile")).toHaveCount(50);
  const ready = Date.now() - started;
  const lcp = await page.evaluate(() => new Promise((resolve) => {
    new PerformanceObserver((list) => resolve(list.getEntries().at(-1).startTime)).observe({ type: "largest-contentful-paint", buffered: true });
  }));
  console.log("perf", { ready, lcp: Math.round(lcp), scriptKB: Math.round(scriptBytes / 1024) });
  expect(ready).toBeLessThan(4000);
  expect(lcp).toBeLessThan(2500);
  expect(scriptBytes).toBeLessThan(700 * 1024);
});

test("a second visit to a stock uses the loaded history", async ({ page }) => {
  let requests = 0;
  // Other pages load the index history, so count this stock's only
  page.on("request", (r) => { if (r.url().includes("/TCS.NS/candles")) requests += 1; });
  await page.goto("/stocks/tcs");
  await expect(canvas(page, "price-chart")).toBeVisible();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Screener" }).click();
  await expect(page.getByRole("heading", { name: "Stock screener" })).toBeVisible();
  await page.goBack();
  await expect(canvas(page, "price-chart")).toBeVisible();
  expect(requests).toBe(1);
});
