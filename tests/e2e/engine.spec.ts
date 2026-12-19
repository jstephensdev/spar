import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ENGINE_URL } from "../../src/engine/stockfish";
import { openGame, openMoveBox, playMoves } from "./game";

// These run Stockfish itself, or break it.

test("BOT-02, BOARD-04, A11Y-09: Stockfish replies to your move, not instantly", async ({
  page,
}) => {
  await openGame(page);
  const announcement = page.getByRole("status");

  await playMoves(page, "e2 e4");
  const moved = Date.now();
  await expect(announcement).toContainText("Bot played", { timeout: 10_000 });

  expect(Date.now() - moved).toBeGreaterThanOrEqual(500);
  await expect(page.getByRole("grid")).not.toHaveAttribute("aria-readonly");
});

test("FLOW-03, BOARD-02: as Black, the board is flipped and Stockfish starts", async ({ page }) => {
  await openGame(page, { color: "black" });
  const top = async (name: string) =>
    (await page.locator(`[data-square="${name}"]`).boundingBox())!.y;

  expect(await top("a8")).toBeGreaterThan(await top("a1"));
  await expect(page.getByRole("status")).toContainText("Bot played", { timeout: 10_000 });
});

test("BOT-01: the page responds while Stockfish thinks", async ({ page }) => {
  await openGame(page);
  const box = await openMoveBox(page);

  await playMoves(page, "e2 e4");
  await box.fill("d4");
  await box.press("Enter");

  await expect(page.getByRole("alert")).toHaveText("You can't move right now.");
  await expect(page.getByRole("status")).toContainText("You played");
  await expect(page.getByRole("status")).toContainText("Bot played", { timeout: 10_000 });
});

test("BOT-12: a message appears if Stockfish can't run", async ({ page }) => {
  await page.context().route(`**${ENGINE_URL}`, (route) =>
    route.fulfill({
      body: 'throw new Error("broken");',
      contentType: "text/javascript",
      headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
    }),
  );
  await openGame(page);

  await playMoves(page, "e2 e4");

  await expect(page.getByText("The bot stopped working.")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("grid")).toHaveAttribute("aria-readonly", "true");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
