import { expect, test, type Page } from "@playwright/test";

const overflow = (page: Page) =>
  page.evaluate(() => ({
    sideways: document.documentElement.scrollWidth - window.innerWidth,
    down: document.documentElement.scrollHeight - window.innerHeight,
  }));

for (const [width, height] of [
  [1280, 720],
  [1024, 600],
  [390, 664],
  [320, 568],
] as const) {
  test(`RESP-01, RESP-04: nothing needs scrolling at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    // The move box at its tallest: open, with a message showing.
    const box = page.getByRole("textbox", { name: "Move" });
    if (!(await box.isVisible())) await page.getByText("Type a move").click();
    await box.fill("Ke2");
    await box.press("Enter");
    await expect(page.getByRole("alert")).not.toBeEmpty();

    await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
    const { sideways, down } = await overflow(page);
    expect(sideways).toBeLessThanOrEqual(0);
    expect(down).toBeLessThanOrEqual(0);
  });
}

test("RESP-04, A11Y-07: on a phone held sideways the board still fits", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");

  await expect(page.getByRole("grid")).toBeInViewport({ ratio: 1 });
  const square = await page.locator('[data-square="a1"]').boundingBox();
  expect(square!.width).toBeGreaterThanOrEqual(24);
});
