import { expect, test } from "vitest";
import { settingsFor } from "../../../src/engine/strength";

// The values are tuned by calibration, so only their shape is tested.
const TARGETS = Array.from({ length: 25 }, (_, index) => 400 + index * 100);

test("BOT-09: a higher target never plays weaker", () => {
  const levels = TARGETS.map(settingsFor);

  for (const [index, higher] of levels.slice(1).entries()) {
    const lower = levels[index]!;
    expect(higher.depth).toBeGreaterThanOrEqual(lower.depth);
    expect(higher.temperature).toBeLessThanOrEqual(lower.temperature);
    expect(higher.randomChance).toBeLessThanOrEqual(lower.randomChance);
  }
  expect(levels.at(-1)!.depth).toBeGreaterThan(levels[0]!.depth);
  expect(levels.at(-1)!.temperature).toBeLessThan(levels[0]!.temperature);
  expect(levels.at(-1)!.randomChance).toBe(0);
});

test("BOT-09: every level can be searched", () => {
  for (const { depth, candidates } of TARGETS.map(settingsFor)) {
    expect(Number.isInteger(depth) && depth >= 1).toBe(true);
    expect(Number.isInteger(candidates) && candidates >= 2).toBe(true);
  }
});

test("BOT-09: a target between two levels is blended from them", () => {
  const [low, between, high] = [1000, 1100, 1200].map(settingsFor);

  expect(between!.temperature).toBeCloseTo((low!.temperature + high!.temperature) / 2);
  expect(between!.randomChance).toBeCloseTo((low!.randomChance + high!.randomChance) / 2);
});

test("BOT-09: targets beyond the table use its ends", () => {
  expect(settingsFor(100)).toEqual(settingsFor(400));
  expect(settingsFor(3000)).toEqual(settingsFor(2800));
});
