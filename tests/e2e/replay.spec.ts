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

/** Copies the one finished game until there are `count` of them. */
async function multiplyGame(page: Page, count: number) {
  await page.evaluate(
    (count) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("spar");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const transaction = database.transaction("games", "readwrite");
          const games = transaction.objectStore("games");
          games.getAll().onsuccess = (event) => {
            const [game] = (event.target as IDBRequest).result;
            for (let number = 1; number < count; number++) {
              games.add({ ...game, id: `copy-${number}`, endedAt: game.endedAt - number * 60_000 });
            }
          };
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
    count,
  );
}

for (const [width, height] of [
  [1280, 720],
  [320, 568],
] as const) {
  test(`REPLAY-15, REPLAY-16, A11Y-01, RESP-01: a long list at ${width}×${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openReplay(page);
    await multiplyGame(page, 130);
    await page.goto("/games?page=4");

    await expect(page.getByRole("status")).toHaveText("Page 4 of 7 · 130 games");
    const numbers = page.getByRole("link", { name: "Page 3", exact: true });
    await expect(numbers).toBeVisible({ visible: width >= 600 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await noSidewaysScroll(page)).toBe(true);

    await page.getByRole("link", { name: "Next" }).press("Enter");
    await expect(page.getByRole("heading", { name: "Past games" })).toBeFocused();

    await page.getByRole("combobox", { name: "Result" }).selectOption("Won");
    await expect(page.getByRole("status")).toHaveText("No games match these filters.");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await noSidewaysScroll(page)).toBe(true);
  });
}
