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

const LOWEST = 400;
const STEP = 200;

// A first guess, to be replaced by calibration.
// prettier-ignore
const TABLE: [depth: number, candidates: number, temperature: number, randomChance: number][] = [
  [1, 10, 400, 0.35],   // 400
  [1, 10, 320, 0.25],   // 600
  [2, 8, 250, 0.18],    // 800
  [2, 8, 200, 0.12],    // 1000
  [3, 8, 160, 0.08],    // 1200
  [4, 6, 125, 0.05],    // 1400
  [5, 6, 95, 0.03],     // 1600
  [6, 5, 70, 0.015],    // 1800
  [7, 5, 50, 0.008],    // 2000
  [8, 4, 35, 0.004],    // 2200
  [9, 4, 22, 0],        // 2400
  [10, 3, 12, 0],       // 2600
  [12, 3, 5, 0],        // 2800
];

export function settingsFor(targetRating: number): Strength {
  const last = TABLE.length - 1;
  const position = Math.min(last, Math.max(0, (targetRating - LOWEST) / STEP));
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
