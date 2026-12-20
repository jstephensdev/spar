/** The way of choosing moves that games are played with, and stored with (BOT-08). */
export const POLICY_ID = "multipv-softmax@1";

export type BotInput = {
  /** The game so far, such as "e2e4". */
  moves: readonly string[];
  targetRating: number;
  /** Seeded, from `seededRandom`. */
  rng: () => number;
};

/** A way of choosing the bot's moves (see docs/specs/adaptive-bot.md). */
export type BotPolicy = {
  readonly id: string;
  /** A move such as "e2e4" or "e7e8q", and how long the bot should be seen to think. */
  chooseMove: (input: BotInput) => Promise<{ move: string; thinkMs: number }>;
  /** Stops the engine. A move still being chosen fails. */
  quit: () => void;
};
