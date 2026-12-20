import type { Candidate } from "../../src/engine/stockfish";

/** A finished game: 1 if White won, 0.5 for a draw, 0 if Black won. */
export type Result = { white: string; black: string; score: 0 | 0.5 | 1 };

/** How many points one of these is worth on the logistic curve ratings use. */
const SCALE = 400 / Math.LN10;

type Meeting = { opponent: string; score: number; games: number };

/**
 * The rating of each player that makes these results most likely, with the
 * anchors held where they are. One drawn game is added to each pairing, so
 * that a player who only wins or only loses still gets a finite rating.
 */
export function fitRatings(
  results: readonly Result[],
  anchors: Readonly<Record<string, number>>,
): Record<string, number> {
  const meetings = new Map<string, Map<string, Meeting>>();
  const meet = (player: string, opponent: string, score: number) => {
    const all = meetings.get(player) ?? new Map<string, Meeting>();
    meetings.set(player, all);
    const meeting = all.get(opponent) ?? { opponent, score: 0.5, games: 1 };
    all.set(opponent, meeting);
    meeting.score += score;
    meeting.games += 1;
  };
  for (const { white, black, score } of results) {
    meet(white, black, score);
    meet(black, white, 1 - score);
  }

  const start = Object.values(anchors);
  const middle = start.reduce((sum, rating) => sum + rating, 0) / start.length;
  const ratings: Record<string, number> = { ...anchors };
  for (const player of meetings.keys()) ratings[player] ??= middle;

  // One player at a time is moved toward their score, until nothing moves.
  for (let round = 0; round < 10_000; round++) {
    let largest = 0;
    for (const [player, all] of meetings) {
      if (player in anchors) continue;
      let surplus = 0;
      let slope = 0;
      for (const { opponent, score, games } of all.values()) {
        const expected = 1 / (1 + 10 ** ((ratings[opponent]! - ratings[player]!) / 400));
        surplus += score - expected * games;
        slope += games * expected * (1 - expected);
      }
      const step = Math.max(-100, Math.min(100, (SCALE * surplus) / slope));
      ratings[player]! += step;
      largest = Math.max(largest, Math.abs(step));
    }
    if (largest < 0.001) break;
  }
  return ratings;
}

/**
 * What each Stockfish level makes of the bots, less what the games between bots
 * make of them: the bot it played, rated from that pairing alone, minus that
 * bot's place on the ladder. Levels that play as named give about the same
 * number. One that plays below its name gives a higher one.
 */
export function anchorOffsets(results: readonly Result[]): Record<number, number> {
  const isBot = (player: string) => player.startsWith("bot-");
  const between = results.filter(({ white, black }) => isBot(white) && isBot(black));
  const first = between[0]?.white;
  if (!first) return {};
  // Where the ladder starts doesn't matter, as only differences are used.
  const ladder = fitRatings(between, { [first]: 0 });

  const pairings = new Map<number, { bot: string; score: number; games: number }>();
  for (const { white, black, score } of results) {
    if (isBot(white) === isBot(black)) continue;
    const [bot, stockfish] = isBot(white) ? [white, black] : [black, white];
    const elo = Number(stockfish.split("-")[1]);
    // With a drawn game added, as in the fit.
    const pairing = pairings.get(elo) ?? { bot, score: 0.5, games: 1 };
    pairings.set(elo, pairing);
    pairing.score += isBot(white) ? score : 1 - score;
    pairing.games += 1;
  }

  return Object.fromEntries(
    [...pairings]
      .filter(([, { bot }]) => bot in ladder)
      .map(([elo, { bot, score, games }]) => [
        elo,
        elo + 400 * Math.log10(score / (games - score)) - ladder[bot]!,
      ]),
  );
}

/** How much worse this move is than the best one, in centipawns (BOT-09). */
export function moveLoss(scored: readonly Candidate[], move: string): number {
  const chosen = scored.find((candidate) => candidate.move === move);
  if (!chosen) throw new Error(`No score for ${move}`);
  return Math.max(...scored.map(({ score }) => score)) - chosen.score;
}

/** Neighboring levels where the higher one's number isn't the higher. */
export function outOfOrder(byLevel: Readonly<Record<number, number>>): [number, number][] {
  const levels = Object.keys(byLevel)
    .map(Number)
    .sort((a, b) => a - b);
  return levels
    .slice(1)
    .map((level, i): [number, number] => [levels[i]!, level])
    .filter(([lower, higher]) => byLevel[higher]! <= byLevel[lower]!);
}
