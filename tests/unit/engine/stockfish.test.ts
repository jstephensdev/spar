import { expect, test, vi } from "vitest";
import { createStockfish, type EngineWorker } from "../../../src/engine/stockfish";

const FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// Stands in for the Web Worker: records what it's told, and says what we choose.
function fakeWorker() {
  const sent: string[] = [];
  const worker: EngineWorker & { terminated: boolean } = {
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage: (command) => sent.push(command),
    terminate: () => {
      worker.terminated = true;
    },
  };
  const say = (line: string) => worker.onmessage?.({ data: line });
  const crash = () => worker.onerror?.(new Error("worker failed"));
  // What the engine says as it starts up.
  const ready = () => {
    say("uciok");
    say("readyok");
  };
  return { worker, sent, say, crash, ready };
}

test("BOT-01: asks the worker for a move, and answers when it arrives", async () => {
  const { worker, sent, say, ready } = fakeWorker();
  const engine = createStockfish(worker);
  ready();
  const move = engine.bestMove(FEN, 500);

  expect(sent.slice(2)).toEqual([`position fen ${FEN}`, "go movetime 500"]);

  say("info depth 1 score cp 30 pv e2e4");
  say("bestmove e2e4 ponder e7e5");

  await expect(move).resolves.toBe("e2e4");
});

test("BOT-01: one move at a time", async () => {
  const { worker, say } = fakeWorker();
  const engine = createStockfish(worker);
  const first = engine.bestMove(FEN, 500);

  await expect(engine.bestMove(FEN, 500)).rejects.toThrow("already thinking");

  say("bestmove d2d4");
  await expect(first).resolves.toBe("d2d4");
});

test("BOT-01: with no legal move there's nothing to answer", async () => {
  const { worker, say } = fakeWorker();
  const move = createStockfish(worker).bestMove(FEN, 500);
  const rejected = expect(move).rejects.toThrow("no move");

  say("bestmove (none)");

  await rejected;
});

test("BOT-01: if the worker fails, the request fails instead of hanging", async () => {
  const { worker, crash } = fakeWorker();
  const engine = createStockfish(worker);
  const rejected = expect(engine.bestMove(FEN, 500)).rejects.toThrow("Stockfish failed");

  crash();

  await rejected;
  await expect(engine.bestMove(FEN, 500)).rejects.toThrow("Stockfish failed");
});

test("BOT-01: quitting stops the worker and ends a request in progress", async () => {
  const { worker } = fakeWorker();
  const engine = createStockfish(worker);
  const rejected = expect(engine.bestMove(FEN, 500)).rejects.toThrow("quit");

  engine.quit();

  await rejected;
  expect(worker.terminated).toBe(true);
});

test("BOT-12: gives up if there's no answer 10 seconds after the thinking time", async () => {
  vi.useFakeTimers();
  const engine = createStockfish(fakeWorker().worker);
  let failure: Error | undefined;
  engine.bestMove(FEN, 1000).catch((error: Error) => (failure = error));

  await vi.advanceTimersByTimeAsync(10_999);
  expect(failure).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);

  expect(failure?.message).toBe("Stockfish didn't answer");
  vi.useRealTimers();
});

test("BOT-01: waits until the engine is ready before asking for a move", () => {
  const { worker, sent, say } = fakeWorker();
  void createStockfish(worker).bestMove(FEN, 500);
  expect(sent).toEqual(["uci"]);

  say("uciok");
  expect(sent).toEqual(["uci", "isready"]);

  say("readyok");
  expect(sent).toEqual(["uci", "isready", `position fen ${FEN}`, "go movetime 500"]);
});

// "0000" is how the UCI specification writes "no move". Stockfish says "(none)".
test("BOT-01: the specification's empty move means there's nothing to answer", async () => {
  const { worker, say, ready } = fakeWorker();
  const engine = createStockfish(worker);
  ready();
  const rejected = expect(engine.bestMove(FEN, 500)).rejects.toThrow("no move");

  say("bestmove 0000");

  await rejected;
});

test("BOT-07: the engine is given the game's moves, and asked for several at a set depth", () => {
  const { worker, sent, ready } = fakeWorker();
  const engine = createStockfish(worker);
  ready();

  void engine.candidates(["e2e4", "e7e5"], { depth: 6, count: 4 }).catch(() => {});

  expect(sent.slice(2)).toEqual([
    "setoption name MultiPV value 4",
    "position startpos moves e2e4 e7e5",
    "go depth 6",
  ]);
});

test("BOT-07: the deepest line for each candidate is the one kept", async () => {
  const { worker, say, ready } = fakeWorker();
  const engine = createStockfish(worker);
  ready();
  const found = engine.candidates([], { depth: 2, count: 3 });

  say("info depth 1 seldepth 1 multipv 1 score cp 10 nodes 20 pv a2a3");
  say("info depth 2 seldepth 2 multipv 1 score cp 35 nodes 90 pv e2e4 e7e5");
  say("info depth 2 seldepth 2 multipv 2 score cp -20 nodes 90 pv d2d4");
  say("info depth 2 seldepth 3 multipv 3 score mate -2 nodes 90 pv f2f3");
  // A bound is only part of an answer.
  say("info depth 2 seldepth 3 multipv 1 score cp 90 lowerbound nodes 95 pv e2e4");
  say("info string NNUE evaluation enabled");
  say("bestmove e2e4 ponder e7e5");

  await expect(found).resolves.toEqual([
    { move: "e2e4", score: 35 },
    { move: "d2d4", score: -20 },
    { move: "f2f3", score: -2000 },
  ]);
});

test("BOT-07: a forced mate counts as far better than any material", async () => {
  const { worker, say, ready } = fakeWorker();
  const engine = createStockfish(worker);
  ready();
  const found = engine.candidates([], { depth: 2, count: 2 });

  say("info depth 2 multipv 1 score mate 3 pv d1h5");
  say("info depth 2 multipv 2 score cp 5200 pv e2e4");
  say("bestmove d1h5");

  await expect(found).resolves.toEqual([
    { move: "d1h5", score: 2000 },
    { move: "e2e4", score: 2000 },
  ]);
});

test("BOT-12: a search for candidates with no answer is given up on", async () => {
  vi.useFakeTimers();
  const engine = createStockfish(fakeWorker().worker);
  let failure: Error | undefined;
  engine.candidates([], { depth: 6, count: 4 }).catch((error: Error) => (failure = error));

  await vi.advanceTimersByTimeAsync(11_000);

  expect(failure?.message).toBe("Stockfish didn't answer");
  vi.useRealTimers();
});

// Calibration asks for every legal move at once, which can take far longer than a move in a game.
test("BOT-09: a search told to expect longer is given that long, and the same grace", async () => {
  vi.useFakeTimers();
  const engine = createStockfish(fakeWorker().worker);
  let failure: Error | undefined;
  engine
    .candidates([], { depth: 10, count: 40, expectedMs: 60_000 })
    .catch((error: Error) => (failure = error));

  await vi.advanceTimersByTimeAsync(69_999);
  expect(failure).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);

  expect(failure?.message).toBe("Stockfish didn't answer");
  vi.useRealTimers();
});
