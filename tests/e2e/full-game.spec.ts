import { expect, test, type Page } from "@playwright/test";
import { openGame, openMoveBox, routeBot } from "./game";

/** Presses Enter on a control, as someone using only the keyboard would. */
async function enter(page: Page, role: "button" | "link", name: string) {
  const control = page.getByRole(role, { name, exact: true });
  await control.focus();
  await page.keyboard.press("Enter");
}

async function type(page: Page, move: string) {
  await expect(page.getByRole("grid")).not.toHaveAttribute("aria-readonly");
  const box = await openMoveBox(page);
  await box.fill(move);
  await box.press("Enter");
}

test("FLOW-02, FLOW-07, FLOW-09, FLOW-15, REPLAY-10, A11Y-03: a whole game, from New game to Replay, by keyboard", async ({
  page,
}) => {
  // 1. f3 e5 2. g4 Qh4#
  await openGame(page, { botMoves: ["e7e5"] });
  await type(page, "f3");
  await expect(page.getByRole("status")).toContainText("Bot played");

  // Away and back again, part way through.
  await enter(page, "link", "Home");
  // The new bot after resuming has only the mating move left.
  await page.context().unrouteAll();
  await routeBot(page, ["d8h4"]);
  await enter(page, "button", "Resume");
  await type(page, "g4");
  await expect(page.getByRole("status")).toContainText("Bot wins.");

  await enter(page, "button", "Replay");
  await expect(page).toHaveTitle("Replay · Spar");
  // The keys work once the saved game has loaded, which is when its board appears.
  await expect(page.getByRole("grid")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.locator('[data-square="h4"]')).toHaveAccessibleName("h4, black queen");
  await enter(page, "link", "Home");
  await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resume" })).toHaveCount(0);
});
