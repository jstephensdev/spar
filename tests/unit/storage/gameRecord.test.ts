import { expect, test } from "vitest";
import { newClock } from "../../../src/game/clock";
import type { Game } from "../../../src/game/newGame";
import { playMove, resign, timeOut, type Turn } from "../../../src/game/playMove";
import { fromRecord, toRecord } from "../../../src/storage/gameRecord";
import { SETUP } from "../rated";

const FIFTEEN_MINUTES = 15 * 60_000;
// When the game started and when it was saved, as dates in epoch milliseconds.
const SAVED = { id: "game-1", startedAt: 1_000_000, savedAt: 2_000_000, ...SETUP };

/** Plays moves from the start of a game, each at the given time in milliseconds. */
function play(playerColor: Game["playerColor"], ...moves: [move: string, at: number][]): Turn {
  let turn: Turn = { game: { playerColor, moves: [] }, clock: newClock() };
  for (const [move, at] of moves) {
    const [from, to, promotion] = [move.slice(0, 2), move.slice(2, 4), move.slice(4)];
    turn = playMove(turn, { from, to, promotion: promotion || undefined }, at);
  }
  return turn;
}

// 1. e4 e5 2. Nf3, taking 27.6 seconds over Nf3.
const unfinished = () => play("w", ["e2e4", 0], ["e7e5", 1_000], ["g1f3", 28_600]);

test("STORE-02: an unfinished game is stored with its color and your exact time left", () => {
  const record = toRecord(unfinished(), SAVED, 30_000);

  expect(record).toMatchObject({
    id: "game-1",
    startedAt: 1_000_000,
    status: "in-progress",
    playerColor: "w",
    timeControl: { initialMs: FIFTEEN_MINUTES, incrementMs: 0 },
    clockLeftMs: FIFTEEN_MINUTES - 27_600,
  });
  expect(record).not.toHaveProperty("endedAt");
  expect(record).not.toHaveProperty("outcome");
});

test("STORE-02: on your turn, the time used so far is taken off", () => {
  // The clock started with the bot's e5 at 1,000.
  const turn = play("w", ["e2e4", 0], ["e7e5", 1_000]);

  expect(toRecord(turn, SAVED, 6_000).clockLeftMs).toBe(FIFTEEN_MINUTES - 5_000);
});

test("STORE-02, CLOCK-11: the PGN has your time after each of your moves, rounded up", () => {
  const { pgn } = toRecord(unfinished(), SAVED, 30_000);

  expect(pgn).toContain("1. e4 {[%clk 0:15:00]} e5 2. Nf3 {[%clk 0:14:33]} *");
});

test("STORE-02, CLOCK-11: as Black, the times are on Black's moves", () => {
  const turn = play("b", ["e2e4", 0], ["e7e5", 100], ["g1f3", 200]);

  expect(toRecord(turn, SAVED, 200).pgn).toContain("1. e4 e5 {[%clk 0:15:00]} 2. Nf3 *");
});

test("STORE-02, RULES-11: a checkmated game is stored with its outcome and end time", () => {
  // 1. f3 e5 2. g4 Qh4#
  const turn = play("w", ["f2f3", 0], ["e7e5", 0], ["g2g4", 0], ["d8h4", 0]);

  const record = toRecord(turn, SAVED, 0);

  expect(record).toMatchObject({
    status: "finished",
    endedAt: 2_000_000,
    outcome: { kind: "win", winner: "b", reason: "checkmate" },
  });
  expect(record.pgn).toContain('[Result "0-1"]');
  expect(record.pgn).toMatch(/Qh4# 0-1$/);
});

test("STORE-02, RULES-11: a resigned game keeps how it ended", () => {
  const record = toRecord(resign(unfinished(), 30_000), SAVED, 30_000);

  expect(record).toMatchObject({
    status: "finished",
    outcome: { kind: "win", winner: "b", reason: "resignation" },
  });
  expect(record.pgn).toContain('[Result "0-1"]');
});

test("STORE-02, CLOCK-05: a game lost on time is stored with no time left", () => {
  const turn = timeOut(play("b", ["e2e4", 0], ["e7e5", 0], ["g1f3", 0]), FIFTEEN_MINUTES);

  const record = toRecord(turn, SAVED, FIFTEEN_MINUTES);

  expect(record).toMatchObject({
    clockLeftMs: 0,
    outcome: { kind: "win", winner: "w", reason: "timeout" },
  });
  expect(record.pgn).toContain('[Result "1-0"]');
});

test("STORE-02: a stored game reads back with its moves and exact time left", () => {
  const { game, clock } = fromRecord(toRecord(unfinished(), SAVED, 30_000));

  expect(game).toEqual({
    playerColor: "w",
    moves: [
      { from: "e2", to: "e4", leftMs: FIFTEEN_MINUTES },
      { from: "e7", to: "e5" },
      // Recorded times come back in whole seconds.
      { from: "g1", to: "f3", leftMs: FIFTEEN_MINUTES - 27_000 },
    ],
  });
  // Not running yet: resuming the game starts it.
  expect(clock).toEqual({ leftMs: FIFTEEN_MINUTES - 27_600, moved: true });
});

test("STORE-02, CLOCK-02: before your first move, your first move is still free", () => {
  const turn = play("b", ["e2e4", 0]);

  expect(fromRecord(toRecord(turn, SAVED, 5_000)).clock).toEqual(newClock());
});

test("STORE-02: how you lost reads back", () => {
  const record = toRecord(resign(unfinished(), 30_000), SAVED, 30_000);

  expect(fromRecord(record).game.lostBy).toBe("resignation");
});

test("STORE-02, BOARD-07: a promotion reads back as the same piece", () => {
  // The pawn takes its way to a8 and becomes a knight.
  const turn = play(
    "w",
    ["a2a4", 0],
    ["b7b5", 0],
    ["a4b5", 0],
    ["a7a6", 0],
    ["b5a6", 0],
    ["c8b7", 0],
    ["a6b7", 0],
    ["b8c6", 0],
    ["b7a8n", 0],
  );

  expect(fromRecord(toRecord(turn, SAVED, 0)).game.moves.at(-1)).toMatchObject({
    from: "b7",
    to: "a8",
    promotion: "n",
  });
});

test("STORE-02, BOT-08, RATING-08: the game's setup is stored with it", () => {
  expect(toRecord(unfinished(), SAVED, 30_000)).toMatchObject(SETUP);
});
