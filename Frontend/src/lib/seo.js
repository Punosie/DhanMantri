// Titles, descriptions and structured data per page. Used by the app while navigating
// and by scripts/prerender.mjs to write each page's HTML, so both always agree.

import { HERO } from "./landing.js";

export const SITE = "https://dhanmantri-app.vercel.app";

const FAQ = [
  ["Where do the prices come from?", "Daily prices and company figures come from Yahoo Finance. The list of NIFTY 50 companies comes from NSE Indices."],
  ["How often is the data updated?", "Once every trading day, after the Indian and US markets close. DhanMantri does not show live intraday prices."],
  ["Are returns adjusted for splits and dividends?", "Yes. Charts are adjusted for stock splits, and returns also include dividends."],
  ["Is DhanMantri free?", "Yes. It is free and open source, and you only need to sign in if you want your watchlist and practice portfolio on several devices."],
  ["Is this investment advice?", "No. DhanMantri shows past data to help you learn. Past returns do not predict future returns."],
];

export { FAQ };

const crumbs = (...items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + path })),
});

const PAGES = {
  "/": {
    title: "DhanMantri: NIFTY 50 heatmap, stock charts and SIP calculator",
    image: "/og/home.png",
    description: "See the whole NIFTY 50 at a glance, chart 25 years of prices, compare stocks and find out what a past investment or SIP would be worth today. Free.",
    heading: HERO.title,
    keywords: ["NIFTY 50", "NIFTY 50 heatmap", "Indian stock market", "NSE stocks", "stock charts", "SIP calculator"],
    text: HERO.text,
    graph: [
      { "@type": "WebSite", name: "DhanMantri", url: `${SITE}/`, inLanguage: "en-IN" },
      { "@type": "Organization", name: "DhanMantri", url: `${SITE}/`, logo: `${SITE}/icon-512.png`, sameAs: ["https://github.com/Punosie/DhanMantri"] },
      { "@type": "WebApplication", name: "DhanMantri", url: `${SITE}/`, applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "INR" } },
      { "@type": "FAQPage", mainEntity: FAQ.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })) },
    ],
  },
  "/market": {
    title: "NIFTY 50 heatmap: today's gainers and losers | DhanMantri",
    description: "All 50 NIFTY companies on one map, sized by value and coloured by their change over the day, month or year, with the biggest gains and losses.",
    heading: "The NIFTY 50 at a glance",
    keywords: ["NIFTY 50 heatmap", "NIFTY 50 today", "top gainers", "top losers", "NSE heatmap"],
    text: "A daily heatmap of India's 50 largest listed companies, with the biggest gains and losses.",
    image: "/og/market.png",
    graph: [crumbs(["Home", "/"], ["Market", "/market"])],
  },
  "/screener": {
    title: "NIFTY 50 stock screener: P/E, dividend yield and returns | DhanMantri",
    description: "Sort and filter NIFTY 50 stocks by sector, P/E ratio, dividend yield, market value and returns over 1 month to 5 years.",
    heading: "Stock screener",
    keywords: ["stock screener", "NIFTY 50 P/E", "high dividend stocks India", "NSE stocks by market cap"],
    text: "Sort and filter NIFTY 50 companies by sector, valuation, dividend yield and past returns.",
    image: "/og/screener.png",
    graph: [crumbs(["Home", "/"], ["Screener", "/screener"])],
  },
  "/compare": {
    title: "Compare Indian stocks on one chart | DhanMantri",
    description: "Put up to four NIFTY 50 stocks on one chart and compare their total returns over 1 month to 10 years, dividends included.",
    heading: "Compare stocks",
    keywords: ["compare stocks", "stock comparison India", "NIFTY 50 returns", "total return chart"],
    text: "See how up to four stocks performed against each other from the same starting day, dividends included.",
    image: "/og/compare.png",
    graph: [crumbs(["Home", "/"], ["Compare", "/compare"])],
  },
  "/portfolio": {
    title: "Your watchlist and practice portfolio | DhanMantri",
    description: "Follow stocks and practise investing without real money.",
    heading: "Your portfolio",
    text: "Follow stocks and practise investing without real money.",
    noindex: true,
  },
};

const NOT_FOUND = {
  title: "Page not found | DhanMantri",
  description: "This page does not exist.",
  heading: "This page does not exist",
  text: "The address may be mistyped, or the page may have moved.",
  noindex: true,
};

const stockPage = (stock) => {
  const isIndex = stock.type === "index";
  const path = `/stocks/${stock.slug}`;
  const label = isIndex ? "NIFTY 50 index" : `${stock.name} (${stock.ticker})`;
  const listing = stock.inNifty50
    ? `${stock.name} is part of the NIFTY 50 and trades on the ${stock.exchange} as ${stock.ticker}. Sector: ${stock.sector}.`
    : isIndex
      ? "The NIFTY 50 tracks 50 of the largest companies listed on India's National Stock Exchange."
      : `${stock.name} trades on the ${stock.exchange} as ${stock.ticker}. Sector: ${stock.sector}.`;
  return {
    title: isIndex ? "NIFTY 50 chart, history and returns | DhanMantri" : `${stock.name} share price chart and returns (${stock.ticker}) | DhanMantri`,
    description: `${label} price chart with full history, returns from 1 week to 5 years and technical indicators. See what a past investment or SIP would be worth today.`,
    heading: stock.name,
    keywords: isIndex
      ? ["NIFTY 50", "NIFTY 50 chart", "NIFTY 50 history", "NIFTY 50 returns", "NIFTY SIP calculator"]
      : [stock.name, stock.ticker, `${stock.ticker} share price`, `${stock.name} share price`, `${stock.ticker} chart`, `${stock.ticker} returns`, stock.sector],
    text: listing,
    image: "/og/market.png",
    canonical: path,
    graph: [
      crumbs(["Home", "/"], ["Market", "/market"], [stock.name, path]),
      ...(isIndex ? [] : [{ "@type": "Corporation", name: stock.name, tickerSymbol: `${stock.exchange}:${stock.ticker}`, url: SITE + path }]),
    ],
  };
};

/** Everything search engines and social previews need for a path. */
export const pageMeta = (path, bySlug) => {
  const slug = /^\/stocks\/([^/]+)$/.exec(path)?.[1];
  const stock = slug && bySlug.get(slug);
  const page = stock ? stockPage(stock) : PAGES[path] ?? NOT_FOUND;
  return {
    canonical: path,
    image: "/og/market.png",
    graph: [],
    keywords: [],
    ...page,
    robots: page.noindex ? "noindex, follow" : "index, follow, max-image-preview:large",
  };
};

export const STATIC_PATHS = Object.keys(PAGES);
