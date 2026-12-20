import { Chess } from "chess.js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { BotPolicy } from "../../../src/engine/botPolicy";
import { chooseBotMove } from "../../../src/engine/botTurn";
import { seededRandom } from "../../../src/engine/random";

// What the game was set up with.
const GAME = { targetRating: 1400, seed: 42 };

// Fake time, so waiting half a second takes no real time.
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

// A policy that answers at once with each of these moves in turn.
function scripted(moves: (string | Error)[], thinkMs = 1000) {
  const chooseMove = vi.fn(async () => {
    const move = moves.shift();
    if (typeof move !== "string") throw move ?? new Error("nothing left");
    return { move, thinkMs };
  });
  const policy: BotPolicy = { id: "scripted@1", chooseMove, quit: () => {} };
  return { policy, chooseMove };
}

// Runs the turn to the end and gives the move in standard notation.
async function play(chess: Chess, policy: BotPolicy, warn = vi.fn()) {
  const move = chooseBotMove(chess, policy, { ...GAME, warn });
  await vi.runAllTimersAsync();
  return (await move).san;
}

// Whether the move has arrived yet.
function watch(move: Promise<unknown>) {
  const state = { done: false };
  void move.then(() => (state.done = true));
  return state;
}

test.each([
  ["takes as long as the policy asks", 1000, 1000],
  ["never takes less than half a second", 0, 500],
])("BOT-02: a move %s", async (_, thinkMs, expected) => {
  const state = watch(chooseBotMove(new Chess(), scripted(["e2e4"], thinkMs).policy, GAME));

  await vi.advanceTimersByTimeAsync(expected - 1);
  expect(state.done).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(state.done).toBe(true);
});

test("BOT-03: the only legal move is played after half a second, without thinking", async () => {
  const { policy, chooseMove } = scripted([]);
  const move = chooseBotMove(new Chess("7k/8/8/8/8/8/1r6/K7 w - - 0 1"), policy, GAME);
  const state = watch(move);

  await vi.advanceTimersByTimeAsync(499);
  expect(state.done).toBe(false);
  await vi.advanceTimersByTimeAsync(1);

  expect((await move).san).toBe("Kxb2");
  expect(chooseMove).not.toHaveBeenCalled();
});

test("RULES-09: in a lost position the bot still just moves", async () => {
  // White's lone king faces a queen.
  const chess = new Chess("4k3/4q3/8/8/8/8/8/K7 w - - 0 1");
  const choice = chess.moves({ verbose: true })[1]!;

  expect(await play(chess, scripted([choice.lan]).policy)).toBe(choice.san);
});

test("RULES-10: after an illegal suggestion the bot asks again", async () => {
  const warn = vi.fn();
  const { policy, chooseMove } = scripted(["e2e5", "d2d4"]);

  expect(await play(new Chess(), policy, warn)).toBe("d4");
  expect(chooseMove).toHaveBeenCalledTimes(2);
  expect(warn).toHaveBeenCalledOnce();
});

test("RULES-10: after two illegal suggestions the bot plays a legal move", async () => {
  const warn = vi.fn();
  const chess = new Chess();

  expect(chess.moves()).toContain(await play(chess, scripted(["e2e5", "a1a8"]).policy, warn));
  expect(warn).toHaveBeenCalledTimes(2);
});

test("BOT-12: when the engine fails, no move is made for it", async () => {
  const { policy, chooseMove } = scripted([new Error("crashed"), "e2e4"]);

  await expect(chooseBotMove(new Chess(), policy, GAME)).rejects.toThrow("crashed");
  expect(chooseMove).toHaveBeenCalledOnce();
});

test("BOT-07: the policy is given the game's moves, the target, and seeded numbers", async () => {
  const chess = new Chess();
  chess.move("e4");
  const { policy, chooseMove } = scripted(["e7e5"]);

  await play(chess, policy);

  const [[input]] = chooseMove.mock.calls as unknown as [[Record<string, unknown>]];
  expect(input).toMatchObject({ moves: ["e2e4"], targetRating: 1400 });
  expect((input.rng as () => number)()).toBe(seededRandom(42, 1)());
});
