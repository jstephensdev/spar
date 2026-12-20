import { expect, test } from "vitest";
import { afterBreak, isSettling, newRating, rate } from "../../../src/rating/glicko2";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

const settled = { rating: 1500, rd: 50, volatility: 0.06 };

test("RATING-02: a new rating starts with RD 350 and volatility 0.06", () => {
  expect(newRating(1200)).toEqual({ rating: 1200, rd: 350, volatility: 0.06 });
});

test("RATING-04: Glickman's worked example is reproduced", () => {
  const after = rate({ rating: 1500, rd: 200, volatility: 0.06 }, [
    { rating: 1400, rd: 30, score: 1 },
    { rating: 1550, rd: 100, score: 0 },
    { rating: 1700, rd: 300, score: 0 },
  ]);

  expect(after.rating).toBeCloseTo(1464.06, 1);
  expect(after.rd).toBeCloseTo(151.52, 1);
  expect(after.volatility).toBeCloseTo(0.05999, 4);
});

test.each([
  ["less than a day", 23 * HOUR, 50],
  ["one day", DAY, 51.07],
  ["a day and most of another", 47 * HOUR, 51.07],
  ["100 days", 100 * DAY, 115.6],
  ["many years", 10_000 * DAY, 350],
  ["a clock set backwards", -3 * DAY, 50],
])("RATING-05: after %s the RD is right", (_, elapsed, rd) => {
  const after = afterBreak(settled, elapsed);

  expect(after.rd).toBeCloseTo(rd, 1);
  expect(after.rating).toBe(1500);
  expect(after.volatility).toBe(0.06);
});

test.each([
  [350, true],
  [110.1, true],
  [110, false],
  [50, false],
])("RATING-06: with RD %s, still finding the level is %s", (rd, settling) => {
  expect(isSettling({ rating: 1200, rd, volatility: 0.06 })).toBe(settling);
});

test("RATING-09: a loss never takes the rating below 100", () => {
  const after = rate({ rating: 110, rd: 350, volatility: 0.06 }, [
    { rating: 400, rd: 150, score: 0 },
  ]);

  expect(after.rating).toBe(100);
});
