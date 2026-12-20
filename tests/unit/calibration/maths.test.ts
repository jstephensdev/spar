import { expect, test } from "vitest";
import {
  anchorOffsets,
  fitRatings,
  moveLoss,
  outOfOrder,
  type Result,
} from "../../../scripts/calibration/maths";

/** `wins` for the first player, the rest for the second, with colors swapped halfway. */
function results(a: string, b: string, wins: number, losses: number): Result[] {
  return Array.from({ length: wins + losses }, (_, i) => {
    const score = i < wins ? 1 : 0;
    return i % 2 ? { white: b, black: a, score: 1 - score } : { white: a, black: b, score };
  }) as Result[];
}

const anchors = { "stockfish-1500": 1500 };

test("BOT-10: winning three games in four is about 191 points stronger", () => {
  const ratings = fitRatings(results("bot", "stockfish-1500", 750, 250), anchors);

  expect(ratings["stockfish-1500"]).toBe(1500);
  expect(ratings.bot).toBeCloseTo(1691, -1);
});

test("BOT-10: a level that never meets Stockfish is rated through one that does", () => {
  const games = [
    ...results("middle", "stockfish-1500", 250, 750),
    ...results("low", "middle", 250, 750),
  ];

  const ratings = fitRatings(games, anchors);

  expect(ratings.middle).toBeCloseTo(1309, -1);
  expect(ratings.low).toBeCloseTo(1118, -1);
});

test("BOT-10: draws count as half", () => {
  const drawn: Result[] = Array.from({ length: 10 }, () => ({
    white: "bot",
    black: "stockfish-1500",
    score: 0.5,
  }));

  expect(fitRatings(drawn, anchors).bot).toBeCloseTo(1500, 0);
});

test("BOT-10: a level that wins every game still gets a finite rating", () => {
  const ratings = fitRatings(results("bot", "stockfish-1500", 100, 0), anchors);

  expect(ratings.bot).toBeGreaterThan(2000);
  expect(ratings.bot).toBeLessThan(3000);
});

const scored = [
  { move: "e2e4", score: 40 },
  { move: "d2d4", score: 25 },
  { move: "g2g4", score: -110 },
];

test("BOT-09: a move's loss is how much worse it is than the best one", () => {
  expect(moveLoss(scored, "e2e4")).toBe(0);
  expect(moveLoss(scored, "g2g4")).toBe(150);
  expect(() => moveLoss(scored, "a2a3")).toThrow("a2a3");
});

test("BOT-09: levels whose numbers don't keep rising are listed", () => {
  expect(outOfOrder({ 400: 500, 600: 700, 800: 900 })).toEqual([]);
  expect(outOfOrder({ 400: 500, 600: 450, 800: 450 })).toEqual([
    [400, 600],
    [600, 800],
  ]);
});

// The higher bot wins three games in four, so is about 191 points stronger.
const ladder = results("bot-1600", "bot-1400", 750, 250);

test("BOT-10: Stockfish levels that agree with each other shift the bots alike", () => {
  const offsets = anchorOffsets([
    ...ladder,
    ...results("bot-1400", "stockfish-1400", 500, 500),
    // This puts bot-1600 at 1591, as far above bot-1400 as the ladder does.
    ...results("bot-1600", "stockfish-1600", 487, 513),
  ]);

  expect(offsets[1600]! - offsets[1400]!).toBeCloseTo(0, -1);
});

test("BOT-10: a Stockfish level that plays below its name stands out", () => {
  const offsets = anchorOffsets([
    ...ladder,
    ...results("bot-1400", "stockfish-1400", 500, 500),
    // Beaten as often as if it were no stronger than the one named 1400.
    ...results("bot-1600", "stockfish-1600", 750, 250),
  ]);

  expect(offsets[1600]! - offsets[1400]!).toBeCloseTo(200, -1);
});
