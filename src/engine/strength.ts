/** How the bot plays at a target rating (see docs/specs/adaptive-bot.md). */
export type Strength = {
  /** How many moves ahead Stockfish looks. */
  depth: number;
  /** How many of its best moves are chosen among. */
  candidates: number;
  /** In centipawns. The higher it is, the more often a worse move is chosen. */
  temperature: number;
  /** How often any legal move is played instead. */
  randomChance: number;
};

// The settings calibration was run on, weakest first.
// prettier-ignore
const TABLE: [depth: number, candidates: number, temperature: number, randomChance: number][] = [
  [1, 10, 400, 0.35],
  [1, 10, 320, 0.25],
  [2, 8, 250, 0.18],
  [2, 8, 200, 0.12],
  [3, 8, 160, 0.08],
  [4, 6, 125, 0.05],
  [5, 6, 95, 0.03],
  [6, 5, 70, 0.015],
  [7, 5, 50, 0.008],
  [8, 4, 35, 0.004],
  [9, 4, 22, 0],
  [10, 3, 12, 0],
  [12, 3, 5, 0],
];

// The rating each row of the table measured in calibration, on Stockfish's scale.
// Rough above about 2200. If the table changes, these must be measured again.
// prettier-ignore
const MEASURED = [15, 173, 462, 637, 856, 1127, 1373, 1717, 1972, 2340, 2715, 3092, 3431];

/** Where a rating falls in the table: 2.5 is halfway between the third and fourth rows. */
function positionOf(rating: number) {
  const above = MEASURED.findIndex((measured) => measured >= rating);
  if (above === 0) return 0;
  if (above === -1) return MEASURED.length - 1;
  const below = MEASURED[above - 1]!;
  return above - 1 + (rating - below) / (MEASURED[above]! - below);
}

export function settingsFor(targetRating: number): Strength {
  const position = positionOf(targetRating);
  const low = TABLE[Math.floor(position)]!;
  const high = TABLE[Math.ceil(position)]!;
  const blend = (column: 0 | 1 | 2 | 3) =>
    low[column] + (high[column] - low[column]) * (position % 1);
  return {
    depth: Math.round(blend(0)),
    candidates: Math.round(blend(1)),
    temperature: blend(2),
    randomChance: blend(3),
  };
}
