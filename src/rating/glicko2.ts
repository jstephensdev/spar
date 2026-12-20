/**
 * Glicko-2, as described in Mark Glickman's "Example of the Glicko-2 system".
 * The names below follow that paper.
 */

/** A player's strength, and how sure we are of it (see docs/specs/rating.md). */
export type Rating = { rating: number; rd: number; volatility: number };

/** A finished game, seen by the player: 1 for a win, 0.5 for a draw, 0 for a loss. */
export type Result = { rating: number; rd: number; score: 0 | 0.5 | 1 };

/** The RD of a player nothing is known about. No RD goes above it. */
const MAX_RD = 350;
const START_VOLATILITY = 0.06;
/** How much the volatility can change (RATING-03). */
const TAU = 0.5;
const LOWEST_RATING = 100;
/** Above this RD the player's level is still being found (RATING-06). */
const SETTLED_RD = 110;
const DAY_MS = 24 * 60 * 60_000;
/** Between ratings and the smaller scale the sums are done on. */
const SCALE = 173.7178;
const MIDDLE = 1500;

export function newRating(rating: number): Rating {
  return { rating, rd: MAX_RD, volatility: START_VOLATILITY };
}

/** The rating after these games, which are one rating period. */
export function rate(player: Rating, results: readonly Result[]): Rating {
  const mu = (player.rating - MIDDLE) / SCALE;
  const phi = player.rd / SCALE;

  // What the games say: how much they tell us, and how the scores compare
  // with what was expected.
  let information = 0;
  let surprise = 0;
  for (const { rating, rd, score } of results) {
    const g = 1 / Math.sqrt(1 + (3 * (rd / SCALE) ** 2) / Math.PI ** 2);
    const expected = 1 / (1 + Math.exp(-g * (mu - (rating - MIDDLE) / SCALE)));
    information += g ** 2 * expected * (1 - expected);
    surprise += g * (score - expected);
  }
  const variance = 1 / information;

  const volatility = newVolatility(phi, player.volatility, variance, variance * surprise);
  const widened = Math.sqrt(phi ** 2 + volatility ** 2);
  const newPhi = 1 / Math.sqrt(1 / widened ** 2 + information);
  const newMu = mu + newPhi ** 2 * surprise;

  return {
    rating: Math.max(LOWEST_RATING, MIDDLE + SCALE * newMu),
    rd: Math.min(MAX_RD, SCALE * newPhi),
    volatility,
  };
}

/** Step 5 of the paper: there's no formula, so it's narrowed down by trial. */
function newVolatility(phi: number, volatility: number, variance: number, delta: number) {
  const a = Math.log(volatility ** 2);
  const f = (x: number) => {
    const spread = phi ** 2 + variance + Math.exp(x);
    return (Math.exp(x) * (delta ** 2 - spread)) / (2 * spread ** 2) - (x - a) / TAU ** 2;
  };

  // Start with two values on either side of the answer.
  let low = a;
  let high: number;
  if (delta ** 2 > phi ** 2 + variance) {
    high = Math.log(delta ** 2 - phi ** 2 - variance);
  } else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    high = a - k * TAU;
  }

  let fLow = f(low);
  let fHigh = f(high);
  while (Math.abs(high - low) > 0.000001) {
    const next = low + ((low - high) * fLow) / (fHigh - fLow);
    const fNext = f(next);
    if (fNext * fHigh <= 0) {
      low = high;
      fLow = fHigh;
    } else {
      fLow /= 2;
    }
    high = next;
    fHigh = fNext;
  }
  return Math.exp(low / 2);
}

/** The rating after this long without a game: less sure for each full day (RATING-05). */
export function afterBreak(player: Rating, elapsedMs: number): Rating {
  const days = Math.max(0, Math.floor(elapsedMs / DAY_MS));
  const rd = SCALE * Math.sqrt((player.rd / SCALE) ** 2 + player.volatility ** 2 * days);
  return { ...player, rd: Math.min(MAX_RD, rd) };
}

/** Whether the player's level is still being found. */
export function isSettling(player: Rating): boolean {
  return player.rd > SETTLED_RD;
}
