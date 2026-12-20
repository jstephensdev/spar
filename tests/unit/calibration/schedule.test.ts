import { expect, test } from "vitest";
import { LEVELS, remaining, schedule } from "../../../scripts/calibration/schedule";

const matches = schedule(4);
const between = (a: string, b: string) =>
  matches.filter(({ white, black }) => [white, black].sort().join() === [a, b].sort().join());

test("BOT-10: every level from 400 to 2800 is measured", () => {
  expect(LEVELS).toEqual([
    400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600, 2800,
  ]);
});

test("BOT-10: levels play their neighbours and the levels two apart, as both colors", () => {
  for (const [a, b] of [
    ["bot-400", "bot-600"],
    ["bot-400", "bot-800"],
  ] as const) {
    const played = between(a, b);
    expect(played).toHaveLength(4);
    expect(played.filter(({ white }) => white === a)).toHaveLength(2);
  }
  expect(between("bot-400", "bot-1000")).toHaveLength(0);
});

test("BOT-10: levels from 1400 up also play Stockfish limited to the same rating", () => {
  expect(between("bot-1400", "stockfish-1400")).toHaveLength(4);
  expect(between("bot-2800", "stockfish-2800")).toHaveLength(4);
  expect(between("bot-1200", "stockfish-1200")).toHaveLength(0);
});

test("BOT-10: every match has its own ID and seed", () => {
  // 12 neighbours, 11 two apart, 8 against Stockfish.
  expect(matches).toHaveLength(31 * 4);
  expect(new Set(matches.map(({ id }) => id)).size).toBe(matches.length);
  expect(new Set(matches.map(({ seed }) => seed)).size).toBe(matches.length);
});

test("BOT-10: a run that was stopped carries on with the matches not yet played", () => {
  const done = new Set(matches.slice(0, 100).map(({ id }) => id));

  expect(remaining(matches, done)).toEqual(matches.slice(100));
});

test("BOT-10: Stockfish, which is slow, can play fewer games than the bots do", () => {
  const fewer = schedule(4, 2);
  const againstStockfish = fewer.filter(({ id }) => id.includes("stockfish"));

  expect(againstStockfish).toHaveLength(8 * 2);
  expect(fewer).toHaveLength(23 * 4 + 8 * 2);
  // The same games as in a longer run, so that none is played twice.
  for (const match of fewer) expect(matches).toContainEqual(match);
});
