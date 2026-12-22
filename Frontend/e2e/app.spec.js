import { canvas, expect, test, tiles } from "./fixtures";

test("the home page opens on today's market and leads into the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("See the whole market at once");
  const devices = page.getByTestId("devices");
  await expect(devices.locator(".device-laptop .tile")).toHaveCount(50);
  await expect(devices.locator(".device-phone .tile")).toHaveCount(50);
  await expect(devices).toContainText(/of 50 stocks (rose|fell) on \w+day/);
  await expect(page.getByRole("heading", { name: /biggest moves/ })).toBeInViewport();
  await page.evaluate(() => { window.sameDocument = true; });

  await page.getByRole("button", { name: "Find a stock" }).click();
  await expect(page.getByRole("combobox", { name: "Search stocks" })).toBeFocused();
  await page.keyboard.press("Escape");
  await devices.click({ position: { x: 600, y: 300 } });
  await expect(page).toHaveURL(/\/market$/);
  await expect(tiles(page)).toHaveCount(50);
  await page.goBack();
  await expect(devices).toBeVisible();
  await page.getByRole("link", { name: "Start a practice portfolio" }).click();
  await expect(page).toHaveURL(/\/portfolio$/);
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);
});

for (const [width, height] of [[1440, 900], [1366, 640], [1920, 1080]]) {
  test(`the first screen holds together at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".device-phone .tile").first()).toBeVisible();
    await page.waitForTimeout(1200);
    await expect(page.getByRole("link", { name: "Open today’s market" }).first()).toBeInViewport({ ratio: 1 });
    const [words, phone] = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById("hero"));
      return [range, document.querySelector(".device-phone")].map((n) => n.getBoundingClientRect().toJSON());
    });
    expect(words.right).toBeLessThan(phone.left);
  });
}

test("the market page shows all 50 companies and switches period without a request", async ({ page }) => {
  await page.goto("/market");
  await expect(tiles(page)).toHaveCount(50);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/\d+ of 50 stocks (rose|fell) on \w+day/);
  await page.waitForLoadState("networkidle");
  const requests = [];
  page.on("request", (r) => r.url().includes("/api/") && requests.push(r.url()));
  await page.getByRole("radio", { name: "Year" }).check();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/over the past year/);
  expect(requests).toEqual([]);
});

for (const width of [1440, 1100, 412]) {
  test(`the map stays still when the period changes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/market");
    await expect(tiles(page).first()).toBeVisible();
    const top = () => page.getByTestId("heatmap").evaluate((map) => Math.round(map.getBoundingClientRect().top + window.scrollY));
    const before = await top();
    for (const name of ["Month", "Year", "Day"]) {
      await page.getByRole("radio", { name }).check();
      expect(await top()).toBe(before);
    }
  });
}

test("moving between pages never reloads the document", async ({ page }) => {
  await page.goto("/market");
  await page.evaluate(() => { window.sameDocument = true; });
  await tiles(page).first().click();
  await expect(page).toHaveURL(/\/stocks\//);
  await expect(canvas(page, "price-chart")).toBeVisible();
  for (const name of ["Screener", "Compare", "Portfolio", "Market"]) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(await page.evaluate(() => window.sameDocument)).toBe(true);
});

test("chart controls work without new requests and are remembered", async ({ page }) => {
  await page.goto("/stocks/m-and-m");
  await expect(page).toHaveTitle(/Mahindra & Mahindra/);
  await expect(canvas(page, "price-chart")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const requests = [];
  page.on("request", (r) => r.url().includes("/api/") && requests.push(r.url()));

  const change = page.getByTestId("range-change");
  const before = await change.textContent();
  await page.getByRole("radio", { name: "5 years" }).check();
  await expect(change).not.toHaveText(before);
  await page.getByRole("radio", { name: "Candlestick chart" }).check();
  await page.getByRole("button", { name: "Indicators" }).click();
  await page.getByLabel("RSI (momentum)").check();
  await page.getByLabel("50-day average").check();
  await page.keyboard.press("Escape");
  const box = await canvas(page, "price-chart").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 150);
  await expect(page.getByText("Open", { exact: true })).toBeVisible();
  await expect(page.getByText("RSI", { exact: true })).toBeVisible();
  expect(requests).toEqual([]);

  await page.reload();
  await expect(page.getByRole("radio", { name: "5 years" })).toBeChecked();
  await expect(page.getByRole("button", { name: "Indicators (2)" })).toBeVisible();
});

test("the what-if sentence recalculates and explains invalid input", async ({ page }) => {
  await page.goto("/stocks/tcs#what-if");
  const value = page.getByTestId("what-if-value");
  await expect(value).toHaveText(/^₹[\d,]+$/);
  await expect(value).toBeInViewport();
  const monthly = await value.textContent();
  await page.getByLabel("How often").selectOption("once");
  await expect(value).not.toHaveText(monthly);
  await page.getByLabel("Amount").fill("0");
  await expect(page.getByRole("alert")).toContainText("Enter an amount above zero");
});

test("keyboard search opens a stock", async ({ page }) => {
  await page.goto("/market");
  await expect(tiles(page).first()).toBeVisible();
  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox", { name: "Search stocks" });
  await expect(input).toBeFocused();
  await input.fill("infosys");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/stocks\/infy$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("/");
  await expect(input).toBeVisible();
  await input.fill("no such company");
  await expect(page.getByText("No stock matches")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(input).toHaveCount(0);
});

test("compare adds and removes stocks through the address", async ({ page }) => {
  await page.goto("/compare?s=tcs,infy&range=1y");
  await expect(canvas(page, "compare-chart")).toBeVisible();
  await page.getByRole("button", { name: "Add a stock" }).click();
  await page.getByRole("combobox").fill("wipro");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/s=tcs%2Cinfy%2Cwipro/);
  await page.getByRole("button", { name: "Remove Infosys" }).click();
  await expect(page).toHaveURL(/s=tcs%2Cwipro/);
  await expect(page.getByRole("columnheader")).toHaveText(["Tata Consultancy Services", "Wipro"]);
});

test("the screener sorts and filters", async ({ page }) => {
  await page.goto("/screener");
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(50);
  await page.getByRole("button", { name: "High dividends" }).click();
  await expect(page.getByRole("columnheader", { name: "Dividend" })).toHaveAttribute("aria-sort", "descending");
  const yields = (await rows.locator("td:nth-child(8)").allTextContents()).map(parseFloat).filter(Number.isFinite);
  expect(yields).toEqual([...yields].sort((a, b) => b - a));
  await page.getByLabel("Sector").selectOption("Information Technology");
  await expect(page.getByRole("status").filter({ hasText: "stocks" })).toHaveText("4 stocks");
});

test("practice buys and the watchlist survive a reload", async ({ page }) => {
  await page.goto("/portfolio");
  await page.getByRole("button", { name: "Make your first practice buy" }).click();
  await page.getByRole("combobox").fill("titan");
  await page.keyboard.press("Enter");
  await page.getByLabel("Number of shares").fill("7");
  // A Sunday uses the closing price of the last trading day before it
  await page.getByLabel("Purchase date").fill("2025-06-15");
  await expect(page.getByText("13 Jun 2025")).toBeVisible();
  await page.getByRole("button", { name: "Add to portfolio" }).click();
  await expect(page.getByTestId("portfolio-value")).toHaveText(/^₹[\d,]+$/);
  await expect(page.getByText("The same money in the NIFTY 50")).toBeVisible();

  await page.goto("/stocks/itc");
  await page.getByRole("button", { name: "Watch" }).click();
  await page.goto("/portfolio");
  await expect(page.getByRole("link", { name: "ITC" })).toBeVisible();
  await page.getByText("Titan Company").first().click();
  await page.getByRole("button", { name: /Remove purchase of 7/ }).click();
  await expect(page.getByRole("button", { name: "Make your first practice buy" })).toBeVisible();
});

test("the story grows as you scroll", async ({ page }) => {
  await page.goto("/");
  const story = page.getByTestId("story");
  await story.scrollIntoViewIfNeeded();
  await expect(story).toContainText("Put in so far");
  await page.evaluate(() => {
    const section = document.getElementById("story").closest("section");
    window.scrollTo(0, section.offsetTop + section.offsetHeight - window.innerHeight);
  });
  await expect(story).toContainText("Dividends would have added more");
});

test("the theme can be changed and is remembered", async ({ page }) => {
  await page.goto("/market");
  await page.getByRole("button", { name: "Use light theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("saved prices show at once while the server is asleep", async ({ page, problems }) => {
  await page.route("**/api/v1/**", () => {});
  await page.goto("/market");
  await expect(tiles(page)).toHaveCount(50);
  expect(problems).toEqual([]);
});

for (const path of ["/", "/market", "/stocks/tcs", "/screener", "/compare", "/portfolio"]) {
  test(`${path} fits a phone @mobile`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

for (const width of [320, 360, 390, 768, 820, 1024]) {
  test(`the header fits a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/market");
    const signIn = page.getByRole("button", { name: "Sign in" });
    await expect(signIn).toBeVisible();
    const box = await signIn.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.height).toBeLessThan(56);
  });
}
