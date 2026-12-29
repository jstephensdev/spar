import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openGame, playMoves, pressOnFocus } from "./game";

test("STORE-01, FLOW-09, CLOCK-10: a game survives a reload", async ({ page }) => {
  await openGame(page, { botMoves: ["e7e5"] });
  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toHaveText("Bot played pawn to e5.");

  await page.reload();
  await page.getByRole("button", { name: "Resume" }).click();

  await expect(page.locator('[data-square="e4"]')).toHaveAccessibleName("e4, white pawn");
  await expect(page.locator('[data-square="e5"]')).toHaveAccessibleName("e5, black pawn");
});

test("FLOW-15, FLOW-10, A11Y-01, RESP-01: Back leaves the game, which Home keeps", async ({
  page,
}) => {
  await openGame(page, { botMoves: ["e7e5"] });
  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toHaveText("Bot played pawn to e5.");

  // Forward brings the game straight back, as it was left.
  await page.goBack();
  await page.goForward();
  await expect(page.locator('[data-square="e5"]')).toHaveAccessibleName("e5, black pawn");

  await page.goBack();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole("button", { name: "New game" }).click();
  const dialog = page.getByRole("dialog", { name: "You have a game in progress." });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("FLOW-10, FLOW-09, A11Y-03: Home asks again when pressed straight after Escape", async ({
  page,
}) => {
  await openGame(page, { botMoves: ["e7e5"] });
  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toHaveText("Bot played pawn to e5.");
  await page.goBack();

  for (const [name, first] of [
    ["New game", "Resume"],
    ["Resign", "Keep playing"],
  ] as const) {
    const opener = page.getByRole("button", { name, exact: true });
    const focused = page.getByRole("dialog").getByRole("button", { name: first });
    await opener.press("Enter");
    await expect(focused).toBeFocused();

    // The first is the page's: the dialog may have one too.
    await pressOnFocus(opener.first());
    await page.keyboard.press("Escape");

    await expect(focused).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
  }
});

test("STORE-11, RESP-01, RESP-04, A11Y-01: a failed save is shown, with the board in view", async ({
  page,
}) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("No", "QuotaExceededError");
    };
  });
  await openGame(page, { botMoves: ["e7e5"] });
  await playMoves(page, "e2 e4");

  await expect(page.getByText("Not saved: your device is out of storage space.")).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("timer")).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
