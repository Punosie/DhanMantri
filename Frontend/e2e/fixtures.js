import { test as base, expect } from "@playwright/test";

/** Every test also fails on console errors and uncaught exceptions. */
export const test = base.extend({
  problems: [async ({ page }, use) => {
    const problems = [];
    page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    page.on("pageerror", (error) => problems.push(error.message));
    await use(problems);
    expect(problems).toEqual([]);
  }, { auto: true }],
});

export const canvas = (page, id) => page.getByTestId(id).locator("canvas").first();
export const tiles = (page) => page.getByTestId("heatmap").getByRole("link");
export { expect };
