import { expect, type Locator, type Page } from "@playwright/test";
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

/** A new game picks its first color with Math.random, so this fixes it. */
export async function pinColor(page: Page, color: "white" | "black") {
  await page.addInitScript(
    (value) => {
      Math.random = () => value;
    },
    color === "white" ? 0 : 0.9,
  );
}

/** Opens Spar with a known color, and a scripted bot unless Stockfish is wanted. */
export async function openGame(page: Page, { color = "white", botMoves }: Options = {}) {
  await pinColor(page, color);
  if (botMoves) await routeBot(page, botMoves);
  await page.goto("/");
  await pickLevel(page);
  // At the top strength the bot never plays a random move in place of the script.
  if (botMoves) await setRating(page, 2800);
  await newGame(page);
}

/** Replaces the rating, from Home. */
export async function setRating(page: Page, rating: number) {
  await page.getByRole("button", { name: "New game" }).waitFor();
  await page.evaluate(
    (profile) =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open("spar");
        opening.onsuccess = () => {
          const db = opening.result;
          const transaction = db.transaction("profile", "readwrite");
          // Not `put`, which some tests make fail.
          const store = transaction.objectStore("profile");
          store.delete("me");
          store.add(profile, "me");
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    { rating, rd: 350, volatility: 0.06, gamesPlayed: 0 },
  );
  await page.reload();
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

/**
 * Presses a button the moment it's given focus. The browser reports that a dialog
 * has closed a little after it gives focus back, so this lands in between.
 */
export async function pressOnFocus(button: Locator) {
  await button.evaluate((element: HTMLElement) =>
    element.addEventListener("focus", () => element.click(), { once: true }),
  );
}
