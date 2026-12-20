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
  await page.getByRole("link", { name: "Spar" }).click();

  await page.getByRole("link", { name: "Past games" }).click();
  const game = page.getByRole("link", { name: /Lost by checkmate/ });
  await expect(game).toBeInViewport({ ratio: 1 });
  await expect(game).toContainText(/Warm-up · You \d+, bot \d+/);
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

/** Resigns at once, and opens the replay of that game. */
async function openReplay(page: Page) {
  await openGame(page, { botMoves: [] });
  await page.getByRole("button", { name: "Resign", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Resign" }).click();
  await page.getByRole("button", { name: "Replay" }).click();
  await expect(page).toHaveTitle("Replay · Spar");
}

async function layout(page: Page) {
  const boxOf = async (selector: string) => (await page.locator(selector).boundingBox())!;
  return {
    board: await boxOf('[role="grid"]'),
    clock: await boxOf(".player-clock"),
    moves: await boxOf(".move-list"),
    steps: await boxOf(".steps"),
  };
}

const bottom = (box: { y: number; height: number }) => box.y + box.height;

for (const [width, height] of [
  [1280, 720],
  [844, 390],
  [390, 664],
  [320, 568],
] as const) {
  test(`RESP-06, A11Y-07: Replay is laid out like Play at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openReplay(page);

    const { board, clock, moves, steps } = await layout(page);

    await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("timer")).toBeInViewport({ ratio: 1 });
    expect(await noSidewaysScroll(page)).toBe(true);
    if (width > height) {
      for (const part of [clock, moves, steps]) {
        expect(part.x).toBeGreaterThanOrEqual(board.x + board.width);
      }
    } else {
      expect(clock.y).toBeGreaterThanOrEqual(bottom(board));
    }
    expect(moves.y).toBeGreaterThanOrEqual(bottom(clock));
    expect(steps.y).toBeGreaterThanOrEqual(bottom(moves));
    for (const button of await page.locator(".steps button").all()) {
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
