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

// What each of these sets of settings measured in calibration.
test.each([
  [856, { depth: 3, candidates: 8, temperature: 160, randomChance: 0.08 }],
  [1127, { depth: 4, candidates: 6, temperature: 125, randomChance: 0.05 }],
  [1373, { depth: 5, candidates: 6, temperature: 95, randomChance: 0.03 }],
  [1972, { depth: 7, candidates: 5, temperature: 50, randomChance: 0.008 }],
  [2715, { depth: 9, candidates: 4, temperature: 22, randomChance: 0 }],
])("BOT-10: asking for %i uses the settings that measured it", (rating, settings) => {
  expect(settingsFor(rating)).toEqual(settings);
});

test("BOT-09, BOT-10: a target between two measured levels is blended from them", () => {
  // Halfway from 1127 to 1373.
  const between = settingsFor(1250);

  expect(between.temperature).toBeCloseTo(110);
  expect(between.randomChance).toBeCloseTo(0.04);
});

test("BOT-09: targets beyond what was measured use the ends", () => {
  // The weakest settings measured 15, and the strongest 3431.
  expect(settingsFor(0)).toEqual(settingsFor(15));
  expect(settingsFor(4000)).toEqual(settingsFor(3431));
});
