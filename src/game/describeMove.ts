import type { Chess, Color, Move, PieceSymbol } from "chess.js";
import { describeOutcome } from "./describeOutcome";
import { outcomeOf } from "./rules";

const NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/**
 * A move in words, for screen readers. `after` is the game once the move is
 * made, and `player` is the color of the person listening.
 */
export function describeMove(move: Move, after: Chess, player: Color): string {
  const who = move.color === player ? "You" : "Bot";
  const text = `${who} ${action(move)}`;

  if (after.isCheckmate()) return `${text}, checkmate. ${who} ${who === "You" ? "win" : "wins"}.`;

  const sentence = after.inCheck() ? `${text}, check.` : `${text}.`;
  const outcome = outcomeOf(after);
  return outcome ? `${sentence} ${describeOutcome(outcome, player)}` : sentence;
}

function action(move: Move): string {
  if (move.isKingsideCastle()) return "castled kingside";
  if (move.isQueensideCastle()) return "castled queenside";

  // Standard notation adds the starting square only when two pieces of the
  // same kind could make the move, so say it in that case too.
  const ambiguous = /^[NBRQ][a-h1-8]{1,2}x?[a-h][1-8]/.test(move.san);
  const piece = ambiguous ? `${NAMES[move.piece]} from ${move.from}` : NAMES[move.piece];
  const target = move.captured ? `takes ${NAMES[move.captured]} on ${move.to}` : `to ${move.to}`;

  let text = `played ${piece} ${target}`;
  if (move.isEnPassant()) text += ", en passant";
  if (move.promotion) text += `, promoted to ${NAMES[move.promotion]}`;
  return text;
}
