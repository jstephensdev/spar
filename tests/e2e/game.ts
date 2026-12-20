import { expect, type Page } from "@playwright/test";
import { ENGINE_URL } from "../../src/engine/stockfish";

type Options = {
  /** The player's color. */
  color?: "white" | "black";
  /** Replaces Stockfish with a bot that plays these moves, then stays silent. */
  botMoves?: string[];
};

/** Replaces Stockfish with a bot that plays these moves, then stays silent. */
export async function routeBot(page: Page, botMoves: string[]) {
  const body = `
    const moves = ${JSON.stringify(botMoves)};
    onmessage = ({ data }) => {
      if (data === "uci") postMessage("uciok");
      if (data === "isready") postMessage("readyok");
      if (data.startsWith("go") && moves.length) postMessage("bestmove " + moves.shift());
    };`;
  await page.context().route(`**${ENGINE_URL}`, (route) =>
    route.fulfill({
      body,
      contentType: "text/javascript",
      headers: { "Cross-Origin-Embedder-Policy": "require-corp" },
    }),
  );
}

/** Opens Spar with a known color, and a scripted bot unless Stockfish is wanted. */
export async function openGame(page: Page, { color = "white", botMoves }: Options = {}) {
  // A new game picks its first color with Math.random.
  await page.addInitScript(
    (value) => {
      Math.random = () => value;
    },
    color === "white" ? 0 : 0.9,
  );
  if (botMoves) await routeBot(page, botMoves);
  await page.goto("/");
  await pickLevel(page);
  await newGame(page);
}

/** From Welcome. */
export async function pickLevel(page: Page) {
  await page.getByRole("button", { name: "Not sure" }).click();
}

/** From Home. */
export async function newGame(page: Page) {
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("grid").waitFor();
}

/** Clicks each pair of squares as one of your moves, waiting for your turn. */
export async function playMoves(page: Page, moves: string) {
  const names = moves.split(" ");
  for (let index = 0; index < names.length; index += 2) {
    await expect(page.getByRole("grid")).not.toHaveAttribute("aria-readonly");
    await page.locator(`[data-square="${names[index]}"]`).click();
    await page.locator(`[data-square="${names[index + 1]}"]`).click();
  }
}

export async function openMoveBox(page: Page) {
  const box = page.getByRole("textbox", { name: "Move" });
  if (!(await box.isVisible())) await page.getByText("Type a move").click();
  return box;
}
