import type { Color, PieceSymbol } from "chess.js";

const NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const images = import.meta.glob<string>("./pieces/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

type PieceProps = { color: Color; type: PieceSymbol };

/** "white knight": names both the image file and what a screen reader says. */
export function pieceName({ color, type }: PieceProps) {
  return `${color === "w" ? "white" : "black"} ${NAMES[type]}`;
}

export function Piece(piece: PieceProps) {
  const file = pieceName(piece).replace(" ", "-");

  // The square around it has the accessible name, so the image has none.
  return <img className="piece" src={images[`./pieces/${file}.svg`]} alt="" draggable={false} />;
}
