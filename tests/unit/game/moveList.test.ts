import { expect, test } from "vitest";
import { latestMove, numberedMoves } from "../../../src/game/moveList";

test.each([
  [[], []],
  [["e4"], ["1. e4"]],
  [["e4", "e5"], ["1. e4 e5"]],
  [
    ["e4", "e5", "Nf3"],
    ["1. e4 e5", "2. Nf3"],
  ],
])("FLOW-14: the moves %j are numbered as %j", (moves, rows) => {
  expect(numberedMoves(moves)).toEqual(rows);
});

test.each([
  [[], undefined],
  [["e4", "e5", "Nf3"], "2. Nf3"],
  [["e4", "e5"], "1… e5"],
])("FLOW-14: after %j the latest move is %s", (moves, latest) => {
  expect(latestMove(moves)).toBe(latest);
});
