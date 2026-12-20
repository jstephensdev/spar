/** A level every 200 points, as in the strength table. */
export const LEVELS = Array.from({ length: 13 }, (_, i) => 400 + 200 * i);

/** Stockfish's own limited strength starts at 1320, so the lowest to use is this. */
const LOWEST_ANCHOR = 1400;

/** Two players and the seed for one game. Players are "bot-400" or "stockfish-1400". */
export type Match = { id: string; white: string; black: string; seed: number };

const pairings: [string, string][] = LEVELS.flatMap((level, i) => {
  const nearby = [LEVELS[i + 1], LEVELS[i + 2]].filter((other) => other !== undefined);
  const against = nearby.map((other): [string, string] => [`bot-${level}`, `bot-${other}`]);
  if (level >= LOWEST_ANCHOR) against.push([`bot-${level}`, `stockfish-${level}`]);
  return against;
});

/**
 * Every match to play. A game keeps its ID and seed however many are asked
 * for, so a short run counts toward a longer one. They're in rounds, so that
 * a run stopped partway has played every pairing about equally. Stockfish is
 * slow, so its pairings can have fewer games.
 */
export function schedule(gamesPerPairing: number, anchorGames = gamesPerPairing): Match[] {
  return Array.from({ length: gamesPerPairing }, (_, game) =>
    pairings.flatMap(([a, b], pairing) => {
      if (b.startsWith("stockfish") && game >= anchorGames) return [];
      const swapped = game % 2 === 1;
      return {
        id: `${a}:${b}:${game}`,
        white: swapped ? b : a,
        black: swapped ? a : b,
        seed: game * pairings.length + pairing,
      };
    }),
  ).flat();
}

export function remaining(matches: readonly Match[], done: ReadonlySet<string>): Match[] {
  return matches.filter(({ id }) => !done.has(id));
}
