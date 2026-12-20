import type { Mode } from "../storage/profile";

/** The difficulties as the player reads them (FLOW-04). */
export const DIFFICULTIES: Record<Mode, { name: string; description: string }> = {
  warmup: { name: "Warm-up", description: "about your level" },
  spar: { name: "Spar", description: "a bit stronger than you" },
  challenge: { name: "Challenge", description: "much stronger than you" },
};
