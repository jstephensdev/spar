import { expect, test } from "vitest";
import { newClock, timeLeft } from "../../../src/game/clock";
import type { Game } from "../../../src/game/newGame";
import { gameOutcome, playMove, resign, timeOut } from "../../../src/game/playMove";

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

// The player's free first move and the bot's reply, so the clock runs from 0.
const running = () => play("w", ["e2e4", 0], ["e7e5", 0]);

test("CLOCK-05, RULES-11: when your time reaches zero, the bot wins on time", () => {
  const turn = timeOut(running(), FIFTEEN_MINUTES);

  expect(gameOutcome(turn.game)).toEqual({ kind: "win", winner: "b", reason: "timeout" });
  expect(timeLeft(turn.clock, FIFTEEN_MINUTES)).toBe(0);
});

test("CLOCK-05: with any time left, the game goes on", () => {
  const turn = timeOut(running(), FIFTEEN_MINUTES - 1);

  expect(gameOutcome(turn.game)).toBeUndefined();
});

test("CLOCK-07: a move made at zero doesn't count", () => {
  const before = running();
  const turn = playMove(before, { from: "g1", to: "f3" }, FIFTEEN_MINUTES);

  expect(turn.game.moves).toEqual(before.game.moves);
  expect(gameOutcome(turn.game)).toMatchObject({ reason: "timeout" });
});

// The player is Black and mates with 1. f3 e5 2. g4 Qh4#
test.each([
  ["just before zero wins", FIFTEEN_MINUTES - 1, "checkmate"],
  ["at zero loses on time", FIFTEEN_MINUTES, "timeout"],
])("CLOCK-07: a checkmate %s", (_, at, reason) => {
  const before = play("b", ["f2f3", 0], ["e7e5", 0], ["g2g4", 0]);

  const turn = playMove(before, { from: "d8", to: "h4" }, at);

  expect(gameOutcome(turn.game)).toMatchObject({ reason });
});

test("RULES-12: after a timeout, no move is made", () => {
  const over = timeOut(running(), FIFTEEN_MINUTES);

  expect(playMove(over, { from: "g1", to: "f3" }, FIFTEEN_MINUTES)).toBe(over);
});

test("RULES-08, RULES-12: resigning on your turn is a loss, and stops the clock", () => {
  const turn = resign(running(), 4_000);

  expect(gameOutcome(turn.game)).toEqual({ kind: "win", winner: "b", reason: "resignation" });
  expect(timeLeft(turn.clock, 60_000)).toBe(FIFTEEN_MINUTES - 4_000);
});

test("RULES-08: you can resign on the bot's turn", () => {
  const turn = resign(play("b"), 1_000);

  expect(gameOutcome(turn.game)).toEqual({ kind: "win", winner: "w", reason: "resignation" });
});

test("CLOCK-05, RULES-08: resigning after your time ran out is a loss on time", () => {
  const turn = resign(running(), FIFTEEN_MINUTES);

  expect(gameOutcome(turn.game)).toMatchObject({ reason: "timeout" });
});

test("RULES-12: a finished game can't be resigned", () => {
  // 1. f3 e5 2. g4 Qh4#
  const over = play("w", ["f2f3", 0], ["e7e5", 0], ["g2g4", 0], ["d8h4", 0]);

  expect(resign(over, 1_000)).toBe(over);
});
