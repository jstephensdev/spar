import { expect, test } from "vitest";
import { rate } from "../../../src/rating/glicko2";
import { profileAfter, setupGame, type FinishedGame } from "../../../src/rating/ratedGame";
import type { Mode, PlayerProfile } from "../../../src/storage/profile";
import { SETUP } from "../rated";

const DAY = 24 * 60 * 60_000;
const settling: PlayerProfile = { rating: 1200, rd: 350, volatility: 0.06, gamesPlayed: 0 };
const settled: PlayerProfile = { ...settling, rd: 50, gamesPlayed: 20 };

test.each([
  ["warmup", settling, undefined],
  ["spar", settled, undefined],
  ["challenge", settling, "challenge"],
  ["warmup", settled, "warmup"],
] as const)("FLOW-05: the difficulty is %s", (expected, profile, chosen) => {
  expect(setupGame({ ...profile, mode: chosen }, 0, 1).mode).toBe(expected);
});

test.each([
  ["warmup", 1200],
  ["spar", 1275],
  ["challenge", 1375],
] as const)("BOT-05: on %s the bot's target is %i for a 1200 player", (mode, target) => {
  expect(setupGame({ ...settled, mode }, 0, 1).botTargetRating).toBe(target);
});

test.each([
  [100, "warmup", 400],
  [2750, "challenge", 2800],
] as [number, Mode, number][])(
  "BOT-06: for a %i player on %s the target is %i",
  (rating, mode, target) => {
    expect(setupGame({ ...settled, rating, mode }, 0, 1).botTargetRating).toBe(target);
  },
);

test("BOT-08, RATING-07, RATING-08: a game records you, the bot and the seed", () => {
  expect(setupGame({ ...settled, rating: 1462.6, mode: "spar" }, 0, 99)).toEqual({
    mode: "spar",
    playerRatingBefore: 1462.6,
    playerRdBefore: 50,
    botTargetRating: 1538,
    // The bot's rating is its target, and that's well known after calibration.
    botRating: 1538,
    botRd: 50,
    botPolicyId: "multipv-softmax@1",
    seed: 99,
  });
});

test("RATING-05: a break since the last game is counted", () => {
  const profile = { ...settled, lastPlayedAt: 0 };

  expect(setupGame(profile, 100 * DAY, 1).playerRdBefore).toBeCloseTo(115.6, 1);
});

const game = (outcome: FinishedGame["outcome"]): FinishedGame => ({
  ...SETUP,
  playerColor: "w",
  outcome,
  endedAt: 5000,
});

test.each([
  ["a win", { kind: "win", winner: "w", reason: "checkmate" }, 1],
  ["a draw", { kind: "draw", reason: "stalemate" }, 0.5],
  ["a loss", { kind: "win", winner: "b", reason: "timeout" }, 0],
] as const)("RATING-03: %s updates the rating against the bot's", (_, outcome, score) => {
  const after = profileAfter(game(outcome), { ...settling, gamesPlayed: 3, mode: "spar" });

  expect(after).toEqual({
    ...rate(settling, [{ rating: 1200, rd: 150, score }]),
    gamesPlayed: 4,
    mode: "spar",
    lastPlayedAt: 5000,
  });
});
