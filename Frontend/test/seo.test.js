import { expect, test } from "vitest";
import stocks from "../../shared/stocks.json";
import { search } from "../src/lib/catalog";
import { percent, price } from "../src/lib/format";
import { pageMeta, STATIC_PATHS } from "../src/lib/seo";

const bySlug = new Map(stocks.map((s) => [s.slug, s]));

test("every page has its own title and a full description", () => {
  const pages = [...STATIC_PATHS, ...stocks.map((s) => `/stocks/${s.slug}`)].map((p) => pageMeta(p, bySlug));
  expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
  expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
  expect(pages.every((p) => !p.title.startsWith("Page not found"))).toBe(true);
});

test("private and unknown pages stay out of search", () => {
  for (const path of ["/portfolio", "/nope", "/stocks/nope"]) expect(pageMeta(path, bySlug).robots).toContain("noindex");
});

test("search ranks tickers and names before sectors", () => {
  expect(search("tcs")[0].ticker).toBe("TCS");
  expect(search("bank")[0].name).toMatch(/Bank/);
  expect(search("m&m")[0].ticker).toBe("M&M");
  expect(search("zzz")).toEqual([]);
});

test("numbers carry their sign and currency", () => {
  expect([percent(1.234), percent(-1.234), percent(0.001), percent(null)]).toEqual(["+1.23%", "−1.23%", "0.00%", "–"]);
  expect([price(-6.68, "INR"), price(1234567.5, "INR"), price(5, "USD")]).toEqual(["−₹6.68", "₹12,34,567.50", "$5.00"]);
});
