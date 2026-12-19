import type { Move } from "chess.js";

type Parsed = { move: Move } | { error: string };

// "+" (check) and "#" (mate) are optional when typing.
const withoutSuffix = (san: string) => san.replace(/[+#]$/, "");
// Nbd2 → Nd2, to spot that two pieces of a kind could go there.
const withoutOrigin = (san: string) => san.replace(/^([NBRQK])[a-h]?[1-8]?(x?[a-h][1-8])/, "$1$2");
const withoutPromotion = (san: string) => san.replace(/=[QRBN]/, "");

/** The ways a typed move can be meant: `nf3` as `Nf3`, `0-0` as `O-O`. */
function readings(text: string): string[] {
  const typed = withoutSuffix(text).replace(/=[qrbn]$/, (piece) => piece.toUpperCase());
  if (/^[o0](-[o0]){1,2}$/i.test(typed)) return [typed.replace(/[o0]/gi, "O")];

  // A lowercase first letter may be a piece. The reading as typed comes first,
  // so a small "b" means the b-pawn when it can make the move.
  const asPiece = typed.replace(/^[nbrqk](?=[a-h1-8x])/, (piece) => piece.toUpperCase());
  return [...new Set([typed, asPiece])];
}

/** Matches typed algebraic notation against the moves that can be made. */
export function parseMove(input: string, legalMoves: readonly Move[]): Parsed {
  const text = input.trim();
  if (!text) return { error: "Type a move, such as e4 or Nf3." };

  const typed = readings(text);
  const matching = (simplify: (san: string) => string, wanted = typed) =>
    legalMoves.filter((move) => wanted.includes(simplify(withoutSuffix(move.san))));

  const asTyped = matching((san) => san, typed.slice(0, 1));
  const exact = asTyped.length ? asTyped : matching((san) => san);
  if (exact.length === 1) return { move: exact[0]! };

  const severalPieces = matching(withoutOrigin);
  if (severalPieces.length > 1) {
    const choices = severalPieces.map((move) => withoutSuffix(move.san)).sort();
    return { error: `More than one piece can move there. Type ${list(choices)}.` };
  }

  const promotions = matching(withoutPromotion);
  if (promotions.length > 1) {
    // The same order as the promotion picker.
    const choices = promotions
      .sort((a, b) => "qrbn".indexOf(a.promotion!) - "qrbn".indexOf(b.promotion!))
      .map((move) => withoutSuffix(move.san));
    return { error: `Say what the pawn becomes: ${list(choices)}.` };
  }

  return { error: `“${text}” isn't a legal move here.` };
}

/** "a", "a or b", "a, b or c". */
function list(items: string[]) {
  return `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;
}
