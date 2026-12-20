import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newGame, openGame, openMoveBox, playMoves } from "./game";

// Ends with the promotion picker open.
const TO_PROMOTION = "a2 a4 a4 b5 b5 a6 a6 b7 b7 a8";
const BOT_REPLIES = ["b7b5", "a7a6", "c8b7", "b8c6"];

async function openPicker(page: Page) {
  await playMoves(page, TO_PROMOTION);
  return page.getByRole("dialog");
}

/** Controls smaller than 24×24, and buttons whose text spills out of them. */
const badControls = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, input, summary, [role="gridcell"]')]
      .filter((element) => element.checkVisibility())
      .filter((element) => {
        const { width, height } = element.getBoundingClientRect();
        const spills = element.tagName === "BUTTON" && element.scrollWidth > element.clientWidth;
        return width < 24 || height < 24 || spills;
      })
      .map((element) => element.ariaLabel ?? element.textContent),
  );

test("A11Y-07: every target is at least 24×24, including the picker's", async ({ page }) => {
  await openGame(page, { botMoves: BOT_REPLIES });
  await openMoveBox(page);
  expect(await badControls(page)).toEqual([]);

  await openPicker(page);
  expect(await badControls(page)).toEqual([]);
});

test("A11Y-15: everything works at 200% zoom", async ({ page }) => {
  // Zooming a 1280×720 window to 200% leaves 640×360 CSS pixels.
  await page.setViewportSize({ width: 640, height: 360 });
  await openGame(page, { botMoves: BOT_REPLIES });

  await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
  const box = await openMoveBox(page);
  await box.scrollIntoViewIfNeeded();
  await expect(box).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  const picker = await openPicker(page);
  await expect(picker).toBeInViewport({ ratio: 1 });
  expect(await badControls(page)).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("A11Y-16: with reduced motion, nothing animates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGame(page, { botMoves: [] });
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();

  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("A11Y-12: the screen has a title and one top-level heading", async ({ page }) => {
  await openGame(page, { botMoves: [] });

  await expect(page).toHaveTitle("Play · Spar");
  await expect(page.getByRole("heading")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Spar" })).toBeVisible();
});

test("RESP-05: nothing sits under a notch or home indicator", async ({ page }, testInfo) => {
  // Only Chromium lets a test pretend the screen has a notch.
  test.skip(testInfo.project.name !== "pixel");
  const session = await page.context().newCDPSession(page);
  const notch = (insets: Record<string, number>) =>
    session.send("Emulation.setSafeAreaInsetsOverride" as never, { insets } as never);

  // Portrait: notch at the top, home indicator at the bottom.
  await page.setViewportSize({ width: 390, height: 664 });
  await notch({ top: 47, bottom: 34 });
  await openGame(page, { botMoves: [] });
  const box = await openMoveBox(page);
  // Opening the box may have scrolled the page.
  await page.evaluate(() => window.scrollTo(0, 0));
  const heading = (await page.getByRole("heading").boundingBox())!;
  // The box may need scrolling to. At the end of the page it has to be clear.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const input = (await box.boundingBox())!;
  expect(heading.y).toBeGreaterThanOrEqual(47);
  expect(input.y + input.height).toBeLessThanOrEqual(664 - 34);

  // Landscape: notch on the left.
  await page.setViewportSize({ width: 844, height: 390 });
  await notch({ left: 47, right: 47, bottom: 21 });
  await page.reload();
  await newGame(page);
  expect((await page.getByRole("grid").boundingBox())!.x).toBeGreaterThanOrEqual(47);
});
