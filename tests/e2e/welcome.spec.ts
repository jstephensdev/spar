import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("FLOW-01, FLOW-02, A11Y-01, A11Y-03, RESP-01: a first visit picks a level, by keyboard", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Welcome · Spar");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await page.getByRole("button", { name: "I play casually" }).focus();
  await page.keyboard.press("Enter");
  const rating = page.getByText("Rating: 1200 · still finding your level");
  await expect(rating).toBeVisible();
  await expect(page.getByRole("button", { name: "New game" })).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.reload();
  await expect(rating).toBeVisible();
});
