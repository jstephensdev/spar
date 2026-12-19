import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("A11Y-01: the first screen has no axe violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Spar" })).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

// No criterion ID: this checks a deployment requirement in docs/engineering.md.
test("the production image is cross-origin isolated", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
});
