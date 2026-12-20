import { expect, test } from "vitest";
import { resultsFile } from "../../../scripts/calibration/store";

const botGame = { id: "a", white: "bot-400", black: "bot-600", seed: 1 };
const anchorGame = { id: "b", white: "stockfish-1400", black: "bot-1400", seed: 2 };
const setup = { bot: "as it is", anchorMs: 3000 };

test("BOT-10: giving Stockfish more time keeps the games between bots", () => {
  expect(resultsFile(botGame, { ...setup, anchorMs: 200 })).toBe(resultsFile(botGame, setup));
  expect(resultsFile(anchorGame, { ...setup, anchorMs: 200 })).not.toBe(
    resultsFile(anchorGame, setup),
  );
});

test("BOT-10: changing how the bot plays starts every game again", () => {
  for (const game of [botGame, anchorGame]) {
    expect(resultsFile(game, { ...setup, bot: "changed" })).not.toBe(resultsFile(game, setup));
  }
});
