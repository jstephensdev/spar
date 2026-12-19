import { Chess, type Color } from "chess.js";

// How a game ended. Milestone 3 adds resignation and timeouts (RULES-11).
export type Outcome =
  | { kind: "win"; winner: Color; reason: "checkmate" }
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
