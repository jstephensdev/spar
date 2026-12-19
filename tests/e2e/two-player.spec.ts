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

test("BOARD-11: the board stops taking input after checkmate", async ({ page }) => {
  await page.goto("/");
  const square = (name: string) => page.locator(`[data-square="${name}"]`);

  // 1. f3 e5 2. g4 Qh4#
  for (const name of ["f2", "f3", "e7", "e5", "g2", "g4", "d8", "h4"]) {
    await square(name).click();
  }
  await square("e2").click();

  await expect(page.getByRole("grid")).toHaveAttribute("aria-readonly", "true");
  await expect(square("e2")).not.toHaveAttribute("aria-selected");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("BOARD-07, BOARD-10: a pawn can be promoted", async ({ page }) => {
  await page.goto("/");
  const square = (name: string) => page.locator(`[data-square="${name}"]`);

  const moves = "a2 a4 b7 b5 a4 b5 a7 a6 b5 a6 c8 b7 a6 b7 b8 c6 b7 a8";
  for (const name of moves.split(" ")) await square(name).click();

  const picker = page.getByRole("dialog", { name: "Promote pawn to" });
  await expect(picker).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await picker.getByRole("button", { name: "Knight" }).click();

  await expect(square("a8")).toHaveAccessibleName("a8, white knight");
});

test("BOARD-08, BOARD-09: the last move and a king in check are highlighted", async ({ page }) => {
  await page.goto("/");
  const square = (name: string) => page.locator(`[data-square="${name}"]`);

  // 1. e4 f6 2. Qh5+
  for (const name of "e2 e4 f7 f6 d1 h5".split(" ")) await square(name).click();

  await expect(square("d1")).toHaveAttribute("data-last-move");
  await expect(square("h5")).toHaveAttribute("data-last-move");
  await expect(square("e8")).toHaveAttribute("data-check");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("A11Y-09, A11Y-10: moves and checkmate are announced", async ({ page }) => {
  await page.goto("/");
  const square = (name: string) => page.locator(`[data-square="${name}"]`);
  const announcement = page.getByRole("status");
  await expect(announcement).toBeEmpty();

  // 1. f3 e5 2. g4 Qh4#
  for (const name of "f2 f3 e7 e5 g2 g4 d8 h4".split(" ")) await square(name).click();

  await expect(announcement).toHaveText("Bot played queen to h4, checkmate. Bot wins.");
});

test("A11Y-05, RESP-08: moves can be typed, from a box closed on phones", async ({
  page,
  viewport,
}) => {
  await page.goto("/");
  const box = page.getByRole("textbox", { name: "Move" });
  if (viewport!.width < 600) {
    await expect(box).toBeHidden();
    await page.getByText("Type a move").click();
  }

  await box.fill("Ke2");
  await box.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("“Ke2” isn't a legal move here.");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await box.fill("nf3");
  await box.press("Enter");
  await expect(page.locator('[data-square="f3"]')).toHaveAccessibleName("f3, white knight");
});
