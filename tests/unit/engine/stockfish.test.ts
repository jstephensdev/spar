import { expect, test } from "vitest";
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
  return { worker, sent, say, crash };
}

test("BOT-01: asks the worker for a move, and answers when it arrives", async () => {
  const { worker, sent, say } = fakeWorker();
  const move = createStockfish(worker).bestMove(FEN, 500);

  expect(sent).toEqual(["uci", `position fen ${FEN}`, "go movetime 500"]);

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
