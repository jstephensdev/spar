import { replay } from "../game/rules";
import { createStockfish, type Candidate, type EngineWorker } from "./stockfish";
import { settingsFor } from "./strength";

type Input = {
  /** The game so far, such as "e2e4". */
  moves: readonly string[];
  targetRating: number;
  /** Seeded, from `seededRandom`. */
  rng: () => number;
};

const THINK_MS = 1000;

/** Stockfish held back to a target rating (BOT-07, BOT-09). */
export function weakenedBot(worker: EngineWorker) {
  const engine = createStockfish(worker);
  return {
    id: "multipv-softmax@1",
    chooseMove: async ({ moves, targetRating, rng }: Input) => {
      const { depth, candidates, temperature, randomChance } = settingsFor(targetRating);
      if (rng() < randomChance) {
        const chess = replay(moves.map(squares));
        const legal = chess.moves({ verbose: true });
        return { move: pick(legal, rng()).lan, thinkMs: THINK_MS };
      }
      const found = await engine.candidates(moves, { depth, count: candidates });
      return { move: softmax(found, temperature, rng()), thinkMs: THINK_MS };
    },
    quit: () => engine.quit(),
  };
}

/** "e7e8q" as chess.js takes it. */
function squares(move: string) {
  return { from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] };
}

/** One of these, each as likely as the next. */
function pick<T>(items: readonly T[], random: number): T {
  return items[Math.floor(random * items.length)]!;
}

/**
 * One of the candidates, better ones more often. A move worse than the best by
 * `temperature` centipawns is about a third as likely as the best.
 */
function softmax(candidates: readonly Candidate[], temperature: number, random: number): string {
  const best = Math.max(...candidates.map(({ score }) => score));
  const weights = candidates.map(({ score }) => Math.exp((score - best) / temperature));
  let left = random * weights.reduce((sum, weight) => sum + weight);
  const chosen = candidates.find((_, index) => (left -= weights[index]!) < 0);
  return (chosen ?? candidates[0]!).move;
}
