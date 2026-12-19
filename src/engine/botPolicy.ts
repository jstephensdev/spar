import { createStockfish, type EngineWorker } from "./stockfish";

/**
 * A way of choosing the bot's moves. Milestones 3 and 5 add the clocks, the
 * target rating and a seed to what it's given (see docs/specs/adaptive-bot.md).
 */
export type BotPolicy = {
  readonly id: string;
  /** A move such as "e2e4" or "e7e8q", and how long the bot should be seen to think. */
  chooseMove: (input: { fen: string }) => Promise<{ move: string; thinkMs: number }>;
  /** Stops the engine. A move still being chosen fails. */
  quit: () => void;
};

const THINK_MS = 1000;

/** Stockfish at full strength. */
export function stockfishBot(worker: EngineWorker): BotPolicy {
  const engine = createStockfish(worker);
  return {
    id: "stockfish-full@1",
    chooseMove: async ({ fen }) => ({
      move: await engine.bestMove(fen, THINK_MS),
      thinkMs: THINK_MS,
    }),
    quit: () => engine.quit(),
  };
}
