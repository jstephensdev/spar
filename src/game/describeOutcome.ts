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
  // Only the player has a clock and can resign, so the bot won both of these.
  if (outcome.reason === "timeout") return "Bot wins on time.";
  if (outcome.reason === "resignation") return "You resigned. Bot wins.";
  return `${outcome.winner === player ? "You win" : "Bot wins"} by checkmate.`;
}

const SHORT_DRAWS: Record<Extract<Outcome, { kind: "draw" }>["reason"], string> = {
  stalemate: "Draw by stalemate",
  threefold: "Draw by repetition",
  "fifty-move": "Draw by the fifty-move rule",
  "insufficient-material": "Draw: not enough pieces",
};

const REASONS = {
  checkmate: "by checkmate",
  timeout: "on time",
  resignation: "by resignation",
};

/** The result in a few words, for the list of past games (REPLAY-01). */
export function summarizeOutcome(outcome: Outcome, player: Color): string {
  if (outcome.kind === "draw") return SHORT_DRAWS[outcome.reason];
  return `${outcome.winner === player ? "Won" : "Lost"} ${REASONS[outcome.reason]}`;
}
