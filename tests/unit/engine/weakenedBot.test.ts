import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { seededRandom } from "../../../src/engine/random";
import type { EngineWorker } from "../../../src/engine/stockfish";
import { settingsFor } from "../../../src/engine/strength";
import { weakenedBot } from "../../../src/engine/weakenedBot";

// Stands in for Stockfish: it always suggests these, best first.
const SUGGESTED: [move: string, score: number][] = [
  ["e2e4", 300],
  ["d2d4", 100],
  ["g1f3", 0],
];

function fakeEngine(suggested = SUGGESTED, best = "e2e4") {
  const sent: string[] = [];
  const worker: EngineWorker = {
    onmessage: null,
    onerror: null,
    terminate: () => {},
    postMessage: (command) => {
      sent.push(command);
      const say = (line: string) => queueMicrotask(() => worker.onmessage?.({ data: line }));
      if (command === "uci") say("uciok");
      if (command === "isready") say("readyok");
      if (command.startsWith("go")) {
        suggested.forEach(([move, score], index) =>
          say(`info depth 1 multipv ${index + 1} score cp ${score} pv ${move}`),
        );
        say(`bestmove ${best}`);
      }
    },
  };
  return { worker, sent };
}

/** The first move chosen in each of 200 games. */
async function choices(targetRating: number) {
  const bot = weakenedBot(fakeEngine().worker);
  const moves: string[] = [];
  for (let seed = 0; seed < 200; seed++) {
    const rng = seededRandom(seed, 0);
    moves.push((await bot.chooseMove({ moves: [], targetRating, rng })).move);
  }
  return moves;
}

const count = (moves: string[], wanted: string) => moves.filter((move) => move === wanted).length;
const suggestions = SUGGESTED.map(([move]) => move);

test("BOT-07: the same seed, moves and engine output give the same choice", async () => {
  expect(await choices(800)).toEqual(await choices(800));
  // And it isn't always the same move.
  expect(new Set(await choices(800)).size).toBeGreaterThan(1);
});

test("BOT-09: a lower target takes the best move less often", async () => {
  const [low, middle, high] = await Promise.all([800, 1600, 2400].map(choices));

  expect(count(low!, "e2e4")).toBeLessThan(count(middle!, "e2e4"));
  expect(count(middle!, "e2e4")).toBeLessThan(count(high!, "e2e4"));
});

test("BOT-09: a low target sometimes plays a move the engine didn't suggest", async () => {
  const legal = new Chess().moves({ verbose: true }).map((move) => move.lan);
  const low = await choices(400);

  expect(low.every((move) => legal.includes(move))).toBe(true);
  expect(low.some((move) => !suggestions.includes(move))).toBe(true);
  expect((await choices(2800)).every((move) => suggestions.includes(move))).toBe(true);
});

test("BOT-07: the search fits the target, and the bot takes a second", async () => {
  const { worker, sent } = fakeEngine();
  const { depth, candidates } = settingsFor(2800);

  const choice = await weakenedBot(worker).chooseMove({
    moves: ["e2e4", "e7e5"],
    targetRating: 2800,
    rng: () => 0.5,
  });

  expect(sent).toContain(`setoption name MultiPV value ${candidates}`);
  expect(sent).toContain("position startpos moves e2e4 e7e5");
  expect(sent).toContain(`go depth ${depth}`);
  expect(choice.thinkMs).toBe(1000);
});

test("BOT-07: with no candidates listed, the engine's best move is played", async () => {
  const bot = weakenedBot(fakeEngine([], "d2d4").worker);

  const choice = await bot.chooseMove({ moves: [], targetRating: 2800, rng: () => 0.5 });

  expect(choice.move).toBe("d2d4");
});
