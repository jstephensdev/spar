import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openGame } from "./game";

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("FLOW-04, FLOW-07, FLOW-08, A11Y-01, RESP-01: choose a difficulty and see a game's result", async ({
  page,
}) => {
  await openGame(page, { botMoves: [] });
  await page.getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  // By keyboard, from the one that's chosen.
  await page.getByRole("radio", { name: /^Warm-up/ }).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /^Challenge/ })).toBeChecked();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await fits(page)).toBe(true);

  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByText("Difficulty: Challenge")).toBeVisible();
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("button", { name: "Resign", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Resign" }).click();

  await expect(page).toHaveTitle("Game over · Spar");
  await expect(page.getByRole("heading", { name: "Game over" })).toBeVisible();
  await expect(page.getByText(/^Your rating: \d+ → \d+ \(down \d+\)/)).toBeVisible();
  await expect(page.getByText("Difficulty: Challenge")).toBeVisible();
  await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await fits(page)).toBe(true);
});
