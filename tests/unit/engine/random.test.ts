import { expect, test } from "vitest";
import { seededRandom } from "../../../src/engine/random";

const draw = (seed: number, ply: number) => {
  const rng = seededRandom(seed, ply);
  return Array.from({ length: 20 }, rng);
};

test("BOT-07: the same seed and move number give the same numbers", () => {
  expect(draw(42, 7)).toEqual(draw(42, 7));
});

test("BOT-07: another seed or move number gives others", () => {
  expect(draw(43, 7)).not.toEqual(draw(42, 7));
  expect(draw(42, 9)).not.toEqual(draw(42, 7));
});

test("BOT-07: the numbers are spread from 0 up to 1", () => {
  const numbers = Array.from({ length: 1000 }, (_, seed) => seededRandom(seed, 0)());

  expect(numbers.every((number) => number >= 0 && number < 1)).toBe(true);
  const mean = numbers.reduce((sum, number) => sum + number) / numbers.length;
  expect(mean).toBeGreaterThan(0.45);
  expect(mean).toBeLessThan(0.55);
});
