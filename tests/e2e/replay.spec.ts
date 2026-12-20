import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openGame, playMoves } from "./game";

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("REPLAY-01, REPLAY-03, REPLAY-04, A11Y-01, RESP-01: a finished game can be rewatched", async ({
  page,
}) => {
  // 1. f3 e5 2. g4 Qh4#
  await openGame(page, { botMoves: ["e7e5", "d8h4"] });
  await playMoves(page, "f2 f3 g2 g4");
  await expect(page.getByRole("status")).toContainText("Bot wins.");
  await page.getByRole("link", { name: "Home" }).click();

  await page.getByRole("link", { name: "Past games" }).click();
  const game = page.getByRole("link", { name: /Lost by checkmate/ });
  await expect(game).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await noSidewaysScroll(page)).toBe(true);

  await game.press("Enter");
  await expect(page).toHaveTitle("Replay · Spar");
  await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("End");
  await expect(page.locator('[data-square="h4"]')).toHaveAccessibleName("h4, black queen");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator('[data-square="h4"]')).toHaveAccessibleName("h4, empty");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await noSidewaysScroll(page)).toBe(true);
});
