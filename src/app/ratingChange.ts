import type { RatingChange } from "../rating/ratedGame";

/** The change as Game over shows it (FLOW-07). */
export function showChange({ before, after, settling }: RatingChange): string {
  const [from, to] = [Math.round(before), Math.round(after)];
  const difference =
    to === from ? "no change" : to > from ? `up ${to - from}` : `down ${from - to}`;
  const still = settling ? " · still finding your level" : "";
  return `Your rating: ${from} → ${to} (${difference})${still}`;
}

/** The change as screen readers hear it (A11Y-10). */
export function sayChange({ before, after, settling }: RatingChange): string {
  const [from, to] = [Math.round(before), Math.round(after)];
  const change =
    to === from
      ? `Your rating didn't change: ${to}.`
      : `Your rating went ${to > from ? "up" : "down"} ${Math.abs(to - from)}, from ${from} to ${to}.`;
  return settling ? `${change} Still finding your level.` : change;
}
