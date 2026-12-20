import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { nodeEngine } from "../../../scripts/calibration/nodeEngine";
import { createStockfish } from "../../../src/engine/stockfish";

test("BOT-10: the script runs the same Stockfish as the game", async () => {
  const engine = createStockfish(nodeEngine());

  const found = await engine.candidates(["e2e4"], { depth: 2, count: 3 });
  engine.quit();

  expect(found).toHaveLength(3);
  const chess = new Chess();
  chess.move("e4");
  const legal = chess.moves({ verbose: true }).map((move) => move.lan);
  for (const { move } of found) expect(legal).toContain(move);
}, 20_000);

test("BOT-10: Stockfish limited to a rating plays from the moves so far", async () => {
  const worker = nodeEngine();
  const engine = createStockfish(worker);
  worker.postMessage("setoption name UCI_LimitStrength value true");
  worker.postMessage("setoption name UCI_Elo value 1400");

  const move = await engine.bestMoveAfter(["e2e4"], 50);
  engine.quit();

  const chess = new Chess();
  chess.move("e4");
  expect(chess.moves({ verbose: true }).map(({ lan }) => lan)).toContain(move);
}, 20_000);
