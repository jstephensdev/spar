import { expect, test } from "@playwright/test";
import { ENGINE_URL } from "../../src/engine/stockfish";

type EngineWindow = Window & { engineLines: string[] };

// The app doesn't ask Stockfish for moves yet, so the test starts it itself.
test("BOT-01: the board stays responsive while Stockfish thinks", async ({ page }) => {
  await page.goto("/");
  await page.evaluate((url) => {
    const lines: string[] = [];
    (window as unknown as EngineWindow).engineLines = lines;
    const engine = new Worker(url);
    engine.onmessage = (event) => lines.push(String(event.data));
    for (const command of ["uci", "position startpos", "go movetime 3000"]) {
      engine.postMessage(command);
    }
  }, ENGINE_URL);
  const said = (start: string) =>
    page.evaluate(
      (prefix) =>
        (window as unknown as EngineWindow).engineLines.some((line) => line.startsWith(prefix)),
      start,
    );
  await expect.poll(() => said("info depth")).toBe(true);

  await page.locator('[data-square="e2"]').click();
  await expect(page.locator('[data-square="e4"]')).toHaveAccessibleDescription("Legal move");

  // The click was handled while the search was still running.
  expect(await said("bestmove")).toBe(false);
  await expect.poll(() => said("bestmove"), { timeout: 10_000 }).toBe(true);
});
