// Moves in numbered notation (FLOW-14). `moves` is in standard notation, from
// the start of the game, so White's are at the even positions.

/** One row for each move number, such as "1. e4 e5". */
export function numberedMoves(moves: readonly string[]): string[] {
  const rows: string[] = [];
  for (let index = 0; index < moves.length; index += 2) {
    rows.push(`${index / 2 + 1}. ${moves.slice(index, index + 2).join(" ")}`);
  }
  return rows;
}

/** The last move with its number, such as "2. Nf3", or "1… e5" for Black's. */
export function latestMove(moves: readonly string[]): string | undefined {
  if (moves.length === 0) return undefined;
  const dots = moves.length % 2 === 1 ? "." : "…";
  return `${Math.ceil(moves.length / 2)}${dots} ${moves.at(-1)}`;
}
