import { expect, test } from "@playwright/test";
import { openGame } from "./game";

test("FLOW-05, RATING-03: a game counts toward your rating", async ({ page }) => {
  await openGame(page);
  await page.getByRole("button", { name: "Resign", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Resign" }).click();
  await page.getByRole("link", { name: "Home" }).click();

  const rating = page.getByText(/^Rating: \d+/);
  await expect(rating).toBeVisible();
  // Picked "Not sure", which is 1000, and lost.
  expect(Number((await rating.textContent())!.match(/\d+/)![0])).toBeLessThan(1000);

  await page.reload();
  await expect(rating).not.toHaveText("Rating: 1000 · still finding your level");
});
