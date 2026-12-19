import { expect, test } from "vitest";
import { newGame } from "../../../src/game/newGame";

// Stand-ins for Math.random, which returns a number from 0 up to 1.
const low = () => 0.2;
const high = () => 0.8;

test("RULES-01: the first game's color is random", () => {
  expect(newGame(undefined, low).playerColor).toBe("w");
  expect(newGame(undefined, high).playerColor).toBe("b");
});

test("RULES-01: each new game gives the player the other color", () => {
  const first = newGame(undefined, low);
  const second = newGame(first, low);
  const third = newGame(second, low);

  expect([first, second, third].map((game) => game.playerColor)).toEqual(["w", "b", "w"]);
});

test("FLOW-03: a new game starts with no moves played", () => {
  const finished = { playerColor: "w" as const, moves: ["f3", "e5", "g4", "Qh4#"] };

  expect(newGame(finished).moves).toEqual([]);
});
