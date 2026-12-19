import { expect, test } from "vitest";
import { newClock, timeLeft } from "../../../src/game/clock";
import type { Game } from "../../../src/game/newGame";
import { playMove } from "../../../src/game/playMove";

const FIFTEEN_MINUTES = 15 * 60_000;

/** Plays moves from the start of a game, each at the given time in milliseconds. */
function play(playerColor: Game["playerColor"], ...moves: [move: string, at: number][]) {
  let turn = { game: { playerColor, moves: [] } as Game, clock: newClock() };
  for (const [move, at] of moves) {
    const [from, to] = [move.slice(0, 2), move.slice(2)];
    turn = playMove(turn, { from, to }, at);
  }
  return turn;
}

test("CLOCK-11: the time left is recorded with each of your moves, not the bot's", () => {
  const { game } = play("w", ["e2e4", 5_000], ["e7e5", 6_000], ["g1f3", 9_000]);

  expect(game.moves).toEqual([
    { from: "e2", to: "e4", leftMs: FIFTEEN_MINUTES },
    { from: "e7", to: "e5" },
    { from: "g1", to: "f3", leftMs: FIFTEEN_MINUTES - 3_000 },
  ]);
});

test("CLOCK-02: the bot's move starts your clock", () => {
  const { clock } = play("w", ["e2e4", 5_000], ["e7e5", 6_000]);

  expect(timeLeft(clock, 8_000)).toBe(FIFTEEN_MINUTES - 2_000);
});

test("CLOCK-02: as Black, your first move is free too", () => {
  const { clock } = play("b", ["e2e4", 1_000]);

  expect(timeLeft(clock, 60_000)).toBe(FIFTEEN_MINUTES);
});

test("CLOCK-02: a bot move that ends the game doesn't start your clock", () => {
  // 1. f3 e5 2. g4 Qh4#
  const { clock } = play("w", ["f2f3", 0], ["e7e5", 0], ["g2g4", 0], ["d8h4", 0]);

  expect(timeLeft(clock, 60_000)).toBe(FIFTEEN_MINUTES);
});
