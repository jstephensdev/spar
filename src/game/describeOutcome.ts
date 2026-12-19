import type { Color } from "chess.js";
import type { Outcome } from "./rules";

const DRAWS: Record<Extract<Outcome, { kind: "draw" }>["reason"], string> = {
  stalemate: "Draw by stalemate.",
  threefold: "Draw by repetition.",
  "fifty-move": "Draw by the fifty-move rule.",
  "insufficient-material": "Draw: not enough pieces to checkmate.",
};

/** The result of a game in words, for the player of this color (RULES-13). */
export function describeOutcome(outcome: Outcome, player: Color): string {
  if (outcome.kind === "draw") return DRAWS[outcome.reason];
  return `${outcome.winner === player ? "You win" : "Bot wins"} by ${outcome.reason}.`;
}
