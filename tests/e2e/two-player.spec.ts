import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// The milestone 1 end-to-end test. It grows as each step is built.
test("BOARD-03, BOARD-04, A11Y-02: both sides can move, by click and keyboard", async ({
  page,
}) => {
  await page.goto("/");
  const square = (name: string) => page.locator(`[data-square="${name}"]`);

  await square("e2").click();
  await expect(square("e4")).toHaveAccessibleDescription("Legal move");
  // A11Y-01: the board with a selection and markers showing.
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await square("e4").click();
  await expect(square("e4")).toHaveAccessibleName("e4, white pawn");

  // Black's reply, by keyboard. Focus is on e4 after the click.
  for (const key of ["ArrowUp", "ArrowUp", "ArrowUp", "Enter", "ArrowDown", "ArrowDown", "Enter"]) {
    await page.keyboard.press(key);
  }
  await expect(square("e5")).toHaveAccessibleName("e5, black pawn");
});
