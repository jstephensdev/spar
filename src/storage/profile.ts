import type { Rating } from "../rating/glicko2";

export type Mode = "warmup" | "spar" | "challenge";

/** What's kept about the player. There's one, once a starting level is picked. */
export type PlayerProfile = Rating & {
  gamesPlayed: number;
  /** The chosen difficulty, unset until one is picked. */
  mode?: Mode;
  /** Epoch milliseconds. */
  lastPlayedAt?: number;
};
