import { Chess } from "chess.js";

/** Chooses a move, such as "e2e4", after the moves so far. */
export type Mover = (moves: readonly string[]) => Promise<string>;

/** 150 moves each. */
const MAX_PLIES = 300;

/** Plays one game, and scores it for White. */
export async function playMatch(
  white: Mover,
  black: Mover,
  { maxPlies = MAX_PLIES } = {},
): Promise<0 | 0.5 | 1> {
  const chess = new Chess();
  const moves: string[] = [];
  while (!chess.isGameOver() && moves.length < maxPlies) {
    const move = await (chess.turn() === "w" ? white : black)(moves);
    // Throws on a move that can't be made.
    chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
    moves.push(move);
  }
  if (!chess.isCheckmate()) return 0.5;
  return chess.turn() === "w" ? 0 : 1;
}
