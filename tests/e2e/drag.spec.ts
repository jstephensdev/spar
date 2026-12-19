import { expect, test, type Page } from "@playwright/test";
import { openGame } from "./game";

async function center(page: Page, name: string) {
  const box = (await page.locator(`[data-square="${name}"]`).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("BOARD-06: a piece can be dragged, and returns from an illegal square", async ({ page }) => {
  await openGame(page, { botMoves: [] });
  const square = (name: string) => page.locator(`[data-square="${name}"]`);
  async function drag(from: string, to: string) {
    const [start, end] = [await center(page, from), await center(page, to)];
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 5 });
    await page.mouse.up();
  }

  await drag("e2", "e5");
  await expect(square("e2")).toHaveAccessibleName("e2, white pawn");

  await drag("e2", "e4");
  await expect(square("e4")).toHaveAccessibleName("e4, white pawn");
});

test("BOARD-06, RESP-07: dragging by touch moves the piece, not the page", async ({
  page,
}, testInfo) => {
  // Only Chromium lets a test send real touch drags.
  test.skip(testInfo.project.name !== "pixel");
  // Held sideways, the page is taller than the screen, so it could scroll.
  await page.setViewportSize({ width: 844, height: 390 });
  await openGame(page, { botMoves: [] });
  await page.getByText("Type a move").waitFor();

  const [start, end] = [await center(page, "e2"), await center(page, "e4")];
  const session = await page.context().newCDPSession(page);
  const touch = (type: string, points: { x: number; y: number }[]) =>
    session.send("Input.dispatchTouchEvent", { type: type as "touchMove", touchPoints: points });
  await touch("touchStart", [start]);
  for (let step = 1; step <= 5; step++) {
    await touch("touchMove", [{ x: start.x, y: start.y + ((end.y - start.y) * step) / 5 }]);
  }
  await touch("touchEnd", []);

  await expect(page.locator('[data-square="e4"]')).toHaveAccessibleName("e4, white pawn");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole("grid")).toHaveCSS("touch-action", "none");
});
