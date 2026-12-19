import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Ends with the promotion picker open.
const TO_PROMOTION = "a2 a4 b7 b5 a4 b5 a7 a6 b5 a6 c8 b7 a6 b7 b8 c6 b7 a8";

async function openPicker(page: Page) {
  for (const name of TO_PROMOTION.split(" ")) {
    await page.locator(`[data-square="${name}"]`).click();
  }
  return page.getByRole("dialog");
}

async function openMoveBox(page: Page) {
  const box = page.getByRole("textbox", { name: "Move" });
  if (!(await box.isVisible())) await page.getByText("Type a move").click();
  return box;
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
  await page.goto("/");
  await openMoveBox(page);
  expect(await badControls(page)).toEqual([]);

  await openPicker(page);
  expect(await badControls(page)).toEqual([]);
});

test("A11Y-15: everything works at 200% zoom", async ({ page }) => {
  // Zooming a 1280×720 window to 200% leaves 640×360 CSS pixels.
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto("/");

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
  await page.goto("/");
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click();

  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("A11Y-12: the screen has a title and one top-level heading", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Spar");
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
  await page.goto("/");
  const box = await openMoveBox(page);
  await box.scrollIntoViewIfNeeded();
  const heading = (await page.getByRole("heading").boundingBox())!;
  const input = (await box.boundingBox())!;
  expect(heading.y).toBeGreaterThanOrEqual(47);
  expect(input.y + input.height).toBeLessThanOrEqual(664 - 34);

  // Landscape: notch on the left.
  await page.setViewportSize({ width: 844, height: 390 });
  await notch({ left: 47, right: 47, bottom: 21 });
  await page.reload();
  expect((await page.getByRole("grid").boundingBox())!.x).toBeGreaterThanOrEqual(47);
});
