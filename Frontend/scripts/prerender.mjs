// Runs after `vite build`. Writes one HTML file per page with its own title, description,
// structured data and readable content, plus the sitemap and a snapshot of today's prices.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { HERO } from "../src/lib/landing.js";
import { FAQ, pageMeta, SITE, STATIC_PATHS } from "../src/lib/seo.js";

const dist = new URL(`../${process.argv[2] ?? "dist"}/`, import.meta.url);
const stocks = JSON.parse(await readFile(new URL("../../shared/stocks.json", import.meta.url), "utf8"));
const bySlug = new Map(stocks.map((s) => [s.slug, s]));
const template = await readFile(new URL("index.html", dist), "utf8");
const API = process.env.VITE_API_URL || "https://dhanmantri-backend.onrender.com";

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const head = (meta) => {
  const url = SITE + meta.canonical;
  const [title, description] = [escape(meta.title), escape(meta.description)];
  const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@graph": meta.graph }).replaceAll("<", "\\u003c");
  return `<title>${title}</title>
    <meta name="description" content="${description}" />
    ${meta.keywords.length ? `<meta name="keywords" content="${escape(meta.keywords.join(", "))}" />` : ""}
    <meta name="robots" content="${meta.robots}" />
    ${meta.noindex ? "" : `<link rel="canonical" href="${url}" />`}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="DhanMantri" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SITE}${meta.image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    ${meta.graph.length ? `<script type="application/ld+json">${jsonLd}</script>` : ""}`;
};

const link = (path, text) => `<a href="${path}">${escape(text)}</a>`;
const list = (items) => `<ul>${items.map((s) => `<li>${link(`/stocks/${s.slug}`, s.name)}</li>`).join("")}</ul>`;

/** Readable content until the app starts, and for crawlers that do not run scripts. */
const body = (path, meta) => {
  const stock = bySlug.get(path.split("/")[2]);
  const extra = path === "/"
    ? `<h2>NIFTY 50 companies</h2>${list(stocks.filter((s) => s.inNifty50))}<h2>Good to know</h2>${FAQ.map(([q, a]) => `<h3>${escape(q)}</h3><p>${escape(a)}</p>`).join("")}`
    : stock
      ? `${stock.note ? `<p>${escape(stock.note)}</p>` : ""}<h2>More stocks</h2>${list(stocks.filter((s) => s !== stock && (s.sector === stock.sector || s.type === "index")))}`
      : "";
  const header = (tone) => `<div class="${tone}"><header class="page flex h-18 items-center gap-6"><a href="/" class="text-xl font-bold">DhanMantri</a><nav aria-label="Main" class="hidden gap-6 text-muted md:flex">${link("/market", "Market")}${link("/screener", "Screener")}${link("/compare", "Compare")}</nav></header></div>`;
  if (path === "/") {
    return `${header("on-brand bg-ground text-text")}
<main><section class="${HERO.section}"><div class="${HERO.row}"><div class="${HERO.copy}"><h1 class="${HERO.heading}">${escape(HERO.title)}</h1><p class="${HERO.lead}">${escape(HERO.text)}</p></div></div></section><div class="page">${extra}</div></main>`;
  }
  return `${header("")}
<main class="page pt-4 md:pt-8"><h1 class="text-[clamp(2.1rem,4.6vw,4rem)]">${escape(meta.heading)}</h1><p class="mt-3 max-w-prose text-muted">${escape(meta.text)}</p><div class="mt-[100vh]">${extra}</div></main>`;
};

const write = async (file, content) => {
  const target = new URL(file, dist);
  await mkdir(new URL(".", target), { recursive: true });
  await writeFile(target, content);
};

const render = (path, meta) => template
  .replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => head(meta))
  .replace("<!--content-->", () => body(path, meta));

const paths = [...STATIC_PATHS, ...stocks.map((s) => `/stocks/${s.slug}`)];
for (const path of paths) {
  await write(path === "/" ? "index.html" : `${path.slice(1)}.html`, render(path, pageMeta(path, bySlug)));
}
await write("404.html", render("/404", pageMeta("/404", bySlug)));

// Prices for the first paint while the free API server wakes up. The build works without it.
let snapshot = null;
try {
  const response = await fetch(`${API}/api/v1/market`, { signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`API responded ${response.status}`);
  snapshot = await response.json();
} catch (error) {
  console.warn(`No price snapshot: ${error.message}`);
}
await write("snapshot.json", JSON.stringify(snapshot));

const indexed = paths.filter((path) => !pageMeta(path, bySlug).noindex);
// Pages with prices change on every trading day
const lastmod = snapshot?.lastDate ?? new Date().toISOString().slice(0, 10);
await write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexed.map((path) => `  <url><loc>${SITE}${path}</loc><lastmod>${lastmod}</lastmod></url>`).join("\n")}
</urlset>
`);

await write("llms.txt", `# DhanMantri

> ${pageMeta("/", bySlug).description}

Prices are end-of-day, from Yahoo Finance, adjusted for splits. Returns include dividends. Nothing here is investment advice.

## Pages

${STATIC_PATHS.filter((p) => !pageMeta(p, bySlug).noindex).map((p) => { const m = pageMeta(p, bySlug); return `- [${m.heading}](${SITE}${p}): ${m.text}`; }).join("\n")}

## Stocks

${stocks.map((s) => `- [${s.name}](${SITE}/stocks/${s.slug}): ${s.type === "index" ? "index" : `${s.exchange}:${s.ticker}, ${s.sector}`}`).join("\n")}
`);

console.log(`Prerendered ${paths.length + 1} pages, ${indexed.length} in the sitemap, snapshot ${snapshot?.lastDate ?? "missing"}`);
