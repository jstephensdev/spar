import { expect, test, type Page } from "@playwright/test";
import { openGame, openMoveBox } from "./game";

/** Where each part of Play is, as CSS pixels from the top left of the page. */
async function layout(page: Page) {
  const boxOf = async (selector: string) => (await page.locator(selector).boundingBox())!;
  return {
    bot: await boxOf(".opponent"),
    board: await boxOf('[role="grid"]'),
    panel: await boxOf(".panel"),
    clock: await boxOf(".player-clock"),
    moves: await boxOf(".move-list"),
    resign: await boxOf(".controls button"),
  };
}

const bottom = (box: { y: number; height: number }) => box.y + box.height;

for (const [width, height] of [
  [1280, 720],
  [1024, 600],
  [768, 1024],
  [844, 390],
  [640, 360],
  [568, 320],
  [390, 664],
  [320, 568],
] as const) {
  test(`RESP-01, RESP-04: the board and clock are in view at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, { botMoves: [] });
    // The rest at its tallest: the move box open, with a message showing.
    const box = await openMoveBox(page);
    await box.fill("Ke2");
    await box.press("Enter");
    await expect(page.getByRole("alert")).not.toBeEmpty();
    await page.evaluate(() => window.scrollTo(0, 0));

    await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("timer")).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    // A11Y-07
    expect((await layout(page)).board.width / 8).toBeGreaterThanOrEqual(24);
  });
}

for (const [width, height] of [
  [390, 664],
  [320, 568],
  [768, 1024],
] as const) {
  test(`RESP-02: upright at ${width}×${height}, everything is in one column`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, { botMoves: [] });

    const { bot, board, clock, moves, resign } = await layout(page);

    // The board is as wide as the page, up to its 40rem limit.
    expect(board.width).toBe(Math.min(width - 32, 640));
    expect(board.y).toBeGreaterThanOrEqual(bottom(bot));
    expect(clock.y).toBeGreaterThanOrEqual(bottom(board));
    expect(moves.y).toBeGreaterThanOrEqual(bottom(clock));
    expect(resign.y).toBeGreaterThanOrEqual(bottom(moves));
  });
}

for (const [width, height] of [
  [844, 390],
  [568, 320],
] as const) {
  test(`RESP-03: sideways at ${width}×${height}, a panel sits beside the board`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, { botMoves: [] });

    const { bot, board, panel, clock, moves, resign } = await layout(page);

    expect(board.y).toBeGreaterThanOrEqual(bottom(bot));
    for (const part of [clock, moves, resign]) {
      expect(part.x).toBeGreaterThanOrEqual(board.x + board.width);
    }
    expect(Math.abs(panel.y - board.y)).toBeLessThanOrEqual(1);
    expect(moves.y).toBeGreaterThanOrEqual(bottom(clock));
    expect(resign.y).toBeGreaterThanOrEqual(bottom(moves));
  });
}

test("RESP-03, RESP-11: on a wide screen the bot, board and panel are in a row, the board in the middle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openGame(page, { botMoves: [] });

  const { bot, board, panel, clock, moves, resign } = await layout(page);

  expect(bot.x + bot.width).toBeLessThanOrEqual(board.x);
  for (const part of [clock, moves, resign]) {
    expect(part.x).toBeGreaterThanOrEqual(board.x + board.width);
  }
  expect(Math.abs(panel.y - board.y)).toBeLessThanOrEqual(1);
  expect(moves.y).toBeGreaterThanOrEqual(bottom(clock));
  expect(resign.y).toBeGreaterThanOrEqual(bottom(moves));
  // RESP-11: as far from the left edge of the window as from the right.
  expect(Math.abs(board.x + board.width / 2 - 1280 / 2)).toBeLessThanOrEqual(1);
});

test("RESP-11: Home's card is in the middle of a wide window", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openGame(page, { botMoves: [] });
  await page.getByRole("link", { name: "Spar" }).click();

  const card = (await page.locator(".home").boundingBox())!;
  expect(Math.abs(card.x + card.width / 2 - 1280 / 2)).toBeLessThanOrEqual(1);
});

test("RESP-04: on a short screen the board stays large", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openGame(page, { botMoves: [] });

  // All but the heading, the bot and the page's padding.
  expect((await layout(page)).board.height).toBeGreaterThanOrEqual(390 - 9 * 16);
});
