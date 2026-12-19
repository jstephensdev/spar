import { expect, test } from "vitest";
import { stockfishBot } from "../../../src/engine/botPolicy";
import type { EngineWorker } from "../../../src/engine/stockfish";

test("BOT-02: Stockfish is given one second to think", async () => {
  const sent: string[] = [];
  const worker: EngineWorker = {
    onmessage: null,
    onerror: null,
    postMessage: (command) => sent.push(command),
    terminate: () => {},
  };
  const bot = stockfishBot(worker);
  worker.onmessage?.({ data: "uciok" });
  worker.onmessage?.({ data: "readyok" });
  const choice = bot.chooseMove({ fen: "some position" });

  expect(sent).toContain("go movetime 1000");
  worker.onmessage?.({ data: "bestmove e2e4" });

  await expect(choice).resolves.toEqual({ move: "e2e4", thinkMs: 1000 });
});
