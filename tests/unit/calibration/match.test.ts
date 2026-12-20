import { expect, test } from "vitest";
import { playMatch, type Mover } from "../../../scripts/calibration/match";

/** Plays these moves, one after another. */
const playing =
  (...moves: string[]): Mover =>
  async () =>
    moves.shift()!;

test("BOT-10: a match ends at checkmate, scored for White", async () => {
  // 1. f3 e5 2. g4 Qh4#
  expect(await playMatch(playing("f2f3", "g2g4"), playing("e7e5", "d8h4"))).toBe(0);
  // 1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#
  const white = playing("e2e4", "f1c4", "d1h5", "h5f7");
  expect(await playMatch(white, playing("e7e5", "b8c6", "g8f6"))).toBe(1);
});

test("BOT-10: each player is told the moves so far", async () => {
  const seen: string[][] = [];
  const mover =
    (...moves: string[]): Mover =>
    async (played) => {
      seen.push([...played]);
      return moves.shift()!;
    };

  await playMatch(mover("f2f3", "g2g4"), mover("e7e5", "d8h4"));

  expect(seen).toEqual([[], ["f2f3"], ["f2f3", "e7e5"], ["f2f3", "e7e5", "g2g4"]]);
});

test("BOT-10: a repeated position is a draw", async () => {
  const white = playing("g1f3", "f3g1", "g1f3", "f3g1");
  const black = playing("g8f6", "f6g8", "g8f6", "f6g8");

  expect(await playMatch(white, black)).toBe(0.5);
});

test("BOT-10: a match that goes on too long is a draw", async () => {
  expect(await playMatch(playing("e2e4"), playing("e7e5"), { maxPlies: 2 })).toBe(0.5);
});

test("BOT-10: an illegal move stops the run", async () => {
  await expect(playMatch(playing("e2e5"), playing())).rejects.toThrow();
});
