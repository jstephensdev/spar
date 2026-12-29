import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openGame, openMoveBox, playMoves, pressOnFocus } from "./game";

test("BOARD-03, BOARD-04, A11Y-02: you can move by click and keyboard", async ({ page }) => {
  await openGame(page, { botMoves: ["e7e5"] });
  const square = (name: string) => page.locator(`[data-square="${name}"]`);

  await square("e2").click();
  await expect(square("e4")).toHaveAccessibleDescription("Legal move");
  // A11Y-01: the board with a selection and markers showing.
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await square("e4").click();
  await expect(square("e5")).toHaveAccessibleName("e5, black pawn");

  // d2 to d4 by keyboard. Focus is still on e4 after the click.
  for (const key of ["ArrowDown", "ArrowDown", "ArrowLeft", "Enter", "ArrowUp", "ArrowUp"]) {
    await page.keyboard.press(key);
  }
  await page.keyboard.press("Enter");
  await expect(square("d4")).toHaveAccessibleName("d4, white pawn");
});

test("BOARD-11, A11Y-09, A11Y-10: the bot's checkmate is announced and ends input", async ({
  page,
}) => {
  await openGame(page, { botMoves: ["e7e5", "d8h4"] });
  const announcement = page.getByRole("status");
  // RULES-14
  await expect(announcement).toHaveText("New game. You play White.");

  // 1. f3 e5 2. g4 Qh4#
  await playMoves(page, "f2 f3 g2 g4");
  await expect(announcement).toContainText("Bot played queen to h4, checkmate. Bot wins.");
  await page.locator('[data-square="e2"]').click();

  await expect(page.getByRole("grid")).toHaveAttribute("aria-readonly", "true");
  await expect(page.locator('[data-square="e2"]')).not.toHaveAttribute("aria-selected");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("BOARD-07, BOARD-10: a pawn can be promoted", async ({ page }) => {
  await openGame(page, { botMoves: ["b7b5", "a7a6", "c8b7", "b8c6"] });

  await playMoves(page, "a2 a4 a4 b5 b5 a6 a6 b7 b7 a8");
  const picker = page.getByRole("dialog", { name: "Promote pawn to" });
  await expect(picker).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await picker.getByRole("button", { name: "Knight" }).click();

  await expect(page.locator('[data-square="a8"]')).toHaveAccessibleName("a8, white knight");
});

test("BOARD-08, BOARD-09: the last move and a king in check are highlighted", async ({ page }) => {
  await openGame(page, { botMoves: ["f7f6"] });
  const square = (name: string) => page.locator(`[data-square="${name}"]`);

  // 1. e4 f6 2. Qh5+
  await playMoves(page, "e2 e4 d1 h5");

  await expect(square("d1")).toHaveAttribute("data-last-move");
  await expect(square("h5")).toHaveAttribute("data-last-move");
  await expect(square("e8")).toHaveAttribute("data-check");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("A11Y-05, RESP-08: moves can be typed, from a box closed on phones", async ({
  page,
  viewport,
}) => {
  await openGame(page, { botMoves: [] });
  if (viewport!.width < 600) {
    await expect(page.getByRole("textbox", { name: "Move" })).toBeHidden();
  }
  const box = await openMoveBox(page);

  await box.fill("Ke2");
  await box.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("“Ke2” isn't a legal move here.");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await box.fill("nf3");
  await box.press("Enter");
  await expect(page.locator('[data-square="f3"]')).toHaveAccessibleName("f3, white knight");
});

test("RULES-13, RULES-01, FLOW-03: a finished game offers a new one, as the other color", async ({
  page,
}) => {
  await openGame(page, { botMoves: ["e7e5", "d8h4"] });
  await playMoves(page, "f2 f3 g2 g4");

  const button = page.getByRole("button", { name: "New game" });
  await expect(page.getByText("Bot wins by checkmate.")).toBeInViewport({ ratio: 1 });
  await expect(button).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // By keyboard.
  await button.press("Enter");

  await expect(button).toBeHidden();
  await expect(page.locator('[data-square="h8"]')).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("New game. You play Black.");
});

test("FLOW-06, CLOCK-01, CLOCK-02: your clock runs on your turn only", async ({ page }) => {
  // Lets the test jump ahead in time.
  await page.clock.install();
  await openGame(page, { botMoves: ["e7e5"] });
  const clock = page.getByRole("timer");
  await expect(clock).toHaveText("15:00");

  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toHaveText("Bot played pawn to e5.");
  await page.clock.fastForward("01:00");
  // A little real time passes too.
  await expect(clock).toHaveText(/^(14:00|13:5\d)$/);
  await expect(clock).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await playMoves(page, "d2 d4");
  const stopped = await clock.textContent();
  await page.clock.fastForward("01:00");
  await expect(clock).toHaveText(stopped!);
});

test("CLOCK-05, A11Y-10: running out of time ends the game", async ({ page }) => {
  await page.clock.install();
  await openGame(page, { botMoves: ["e7e5"] });
  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toHaveText("Bot played pawn to e5.");

  await page.clock.fastForward("15:00");

  await expect(page.getByRole("status")).toContainText("Bot wins on time.");
  await expect(page.getByRole("timer")).toHaveText("0:00");
  await expect(page.getByRole("grid")).toHaveAttribute("aria-readonly", "true");
  await expect(page.getByRole("button", { name: "New game" })).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("CLOCK-08, A11Y-14: under 30 seconds your clock turns red, with an icon", async ({ page }) => {
  await page.clock.install();
  await openGame(page, { botMoves: ["e7e5"] });
  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toHaveText("Bot played pawn to e5.");
  const clock = page.locator(".player-clock");

  await page.clock.fastForward("14:35");

  await expect(clock.locator("svg")).toBeVisible();
  await expect(clock).toHaveCSS("color", "rgb(122, 0, 0)");
  await expect(page.getByTestId("clock-warning")).toHaveText("30 seconds left on your clock.");
  // A11Y-13: the red is checked for contrast here.
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("RULES-08, A11Y-03, A11Y-10: you can resign with the keyboard", async ({ page }) => {
  await openGame(page, { botMoves: [] });
  const resign = page.getByRole("button", { name: "Resign", exact: true });
  const dialog = page.getByRole("dialog", { name: "Resign this game?" });
  const keep = dialog.getByRole("button", { name: "Keep playing" });

  await resign.press("Enter");
  await expect(keep).toBeFocused();
  await expect(dialog).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Escape keeps playing.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(resign).toBeFocused();

  await resign.press("Enter");
  await dialog.getByRole("button", { name: "Resign" }).press("Enter");

  await expect(page.getByRole("status")).toContainText("You resigned. Bot wins.");
  await expect(page.getByRole("button", { name: "New game" })).toBeFocused();
  await expect(page.getByRole("button", { name: "New game" })).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("RULES-08, A11Y-03: Resign asks again when pressed straight after Escape", async ({
  page,
}) => {
  await openGame(page, { botMoves: [] });
  const resign = page.getByRole("button", { name: "Resign", exact: true });
  const keep = page.getByRole("dialog").getByRole("button", { name: "Keep playing" });
  await resign.press("Enter");
  await expect(keep).toBeFocused();

  // The first is the page's: the dialog has one too.
  await pressOnFocus(resign.first());
  await page.keyboard.press("Escape");

  await expect(keep).toBeFocused();
});

// With the real engine, which has to cope with being stopped mid-search.
test("CLOCK-09: hiding the page pauses your clock and the bot", async ({ page }) => {
  await page.clock.install();
  await openGame(page);
  // A test can't hide its own tab, so the page is told that it's hidden.
  const setVisibility = (state: string) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  const announcement = page.getByRole("status");

  // Away and straight back while the bot is thinking.
  await playMoves(page, "e2 e4");
  await setVisibility("hidden");
  await setVisibility("visible");
  await expect(announcement).toContainText("Bot played");
  await expect(page.getByText("The bot stopped working")).toBeHidden();

  await setVisibility("hidden");
  await page.clock.fastForward("20:00");
  await setVisibility("visible");

  await expect(page.getByRole("timer")).toHaveText(/^(15:00|14:5\d)$/);
  await expect(page.getByRole("grid")).not.toHaveAttribute("aria-readonly");
});

test("FLOW-06, FLOW-14: the move list is open on wide screens, not phones", async ({
  page,
  viewport,
}) => {
  await openGame(page, { botMoves: ["e7e5"] });
  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toHaveText("Bot played pawn to e5.");
  const list = page.getByRole("list", { name: "Moves" });

  if (viewport!.width < 600) {
    await expect(list).toBeHidden();
    await expect(page.locator(".move-list summary")).toContainText("1… e5");
    await page.locator(".move-list summary").press("Enter");
  }

  await expect(list).toHaveText("1. e4 e5");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("FLOW-14: an open list says when there are no moves yet", async ({ page }) => {
  await openGame(page, { botMoves: [] });
  const list = page.locator(".move-list");
  if ((await list.getAttribute("open")) === null) await list.locator("summary").press("Enter");

  await expect(page.getByText("No moves yet")).toBeVisible();
});
