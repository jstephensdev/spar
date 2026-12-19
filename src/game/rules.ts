import { Chess, type Color } from "chess.js";

/** How a game ended (RULES-11). */
export type Outcome =
  | { kind: "win"; winner: Color; reason: "checkmate" | "timeout" | "resignation" }
  | { kind: "draw"; reason: "stalemate" | "threefold" | "fifty-move" | "insufficient-material" };

/** A move as chess.js accepts it: "Nf3", or { from, to, promotion }. */
export type MoveRequest = Parameters<Chess["move"]>[0];

/**
 * The game after these moves from the starting position. A position alone
 * doesn't say what came before it, so the game is rebuilt from its moves to
 * let chess.js see repeated positions.
 */
export function replay(moves: readonly MoveRequest[]): Chess {
  const chess = new Chess();
  for (const move of moves) chess.move(move);
  return chess;
}

/** How the game ended, or undefined while it's still going. */
export function outcomeOf(chess: Chess): Outcome | undefined {
  // Checkmate comes first: it wins even on the move that completes fifty.
  if (chess.isCheckmate()) {
    // The side to move is the one that has been mated.
    return { kind: "win", winner: chess.turn() === "w" ? "b" : "w", reason: "checkmate" };
  }
  if (chess.isStalemate()) return { kind: "draw", reason: "stalemate" };
  if (chess.isInsufficientMaterial()) return { kind: "draw", reason: "insufficient-material" };
  if (chess.isThreefoldRepetition()) return { kind: "draw", reason: "threefold" };
  if (chess.isDrawByFiftyMoves()) return { kind: "draw", reason: "fifty-move" };
  return undefined;
}

/**
 * A loss that the board doesn't show: running out of time or resigning. The
 * position makes no difference, so it isn't asked for (CLOCK-05).
 */
export function lossOf(loser: Color, reason: "timeout" | "resignation"): Outcome {
  return { kind: "win", winner: loser === "w" ? "b" : "w", reason };
}

/** The result as PGN writes it (RULES-11). */
export function pgnResult(outcome: Outcome): "1-0" | "0-1" | "1/2-1/2" {
  if (outcome.kind === "draw") return "1/2-1/2";
  return outcome.winner === "w" ? "1-0" : "0-1";
}
