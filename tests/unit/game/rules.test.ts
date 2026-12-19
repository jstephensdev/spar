import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { lossOf, outcomeOf, pgnResult, replay, type Outcome } from "../../../src/game/rules";

// Nf3 Nf6 Ng1 Ng8 puts every piece back where it started.
const shuffle = ["Nf3", "Nf6", "Ng1", "Ng8"];

test("RULES-02: White moves first", () => {
  expect(replay([]).turn()).toBe("w");
  expect(replay(["e4"]).turn()).toBe("b");
});

test("RULES-02: a new game has no outcome", () => {
  expect(outcomeOf(replay([]))).toBeUndefined();
});

test.each([
  ["White", "w", ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"]],
  ["Black", "b", ["f3", "e5", "g4", "Qh4#"]],
])("RULES-03: checkmate by %s is a win for %s", (_, winner, moves) => {
  expect(outcomeOf(replay(moves))).toEqual({ kind: "win", winner, reason: "checkmate" });
});

test("RULES-04: stalemate is a draw", () => {
  const chess = new Chess("7k/8/8/8/6Q1/8/8/K7 w - - 0 1");
  chess.move("Qg6");

  expect(outcomeOf(chess)).toEqual({ kind: "draw", reason: "stalemate" });
});

test("RULES-05: the same position a third time is a draw", () => {
  expect(outcomeOf(replay([...shuffle, ...shuffle]))).toEqual({
    kind: "draw",
    reason: "threefold",
  });
});

test("RULES-05: the same position twice is not a draw", () => {
  expect(outcomeOf(replay(shuffle))).toBeUndefined();
});

// The number before the last one in a FEN counts half-moves (one side's turn)
// since a capture or pawn move. Fifty moves by each side is 100.
test("RULES-06: fifty moves each without a capture or pawn move is a draw", () => {
  const chess = new Chess("4k3/8/8/8/8/8/8/R3K3 w - - 99 80");
  expect(outcomeOf(chess)).toBeUndefined();

  chess.move("Ra2");

  expect(outcomeOf(chess)).toEqual({ kind: "draw", reason: "fifty-move" });
});

test("RULES-03, RULES-06: checkmate on the hundredth half-move still wins", () => {
  const chess = new Chess("6k1/5ppp/8/8/8/8/8/R5K1 w - - 99 80");
  chess.move("Ra8#");

  expect(outcomeOf(chess)).toEqual({ kind: "win", winner: "w", reason: "checkmate" });
});

test.each([
  ["two kings", "4k3/8/8/8/8/8/8/4K3 w - - 0 1"],
  ["a lone bishop", "4k3/8/8/8/8/8/8/2B1K3 w - - 0 1"],
  ["a lone knight", "4k3/8/8/8/8/8/8/1N2K3 w - - 0 1"],
  ["bishops on the same color", "4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1"],
])("RULES-07: %s is a draw by insufficient material", (_, position) => {
  expect(outcomeOf(new Chess(position))).toEqual({
    kind: "draw",
    reason: "insufficient-material",
  });
});

test.each([
  ["a pawn", "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"],
  ["a rook", "4k3/8/8/8/8/8/8/R3K3 w - - 0 1"],
  ["two knights", "4k3/8/8/8/8/8/8/1N2K1N1 w - - 0 1"],
  ["a knight each", "1n2k3/8/8/8/8/8/8/1N2K3 w - - 0 1"],
  ["bishops on different colors", "2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1"],
])("RULES-07: with %s the game goes on", (_, position) => {
  expect(outcomeOf(new Chess(position))).toBeUndefined();
});

test.each([
  ["w", "b"],
  ["b", "w"],
] as const)("CLOCK-05, RULES-11: when %s runs out of time, %s wins", (loser, winner) => {
  expect(lossOf(loser, "timeout")).toEqual({ kind: "win", winner, reason: "timeout" });
});

test.each([
  ["w", "b"],
  ["b", "w"],
] as const)("RULES-11: when %s resigns, %s wins", (loser, winner) => {
  expect(lossOf(loser, "resignation")).toEqual({ kind: "win", winner, reason: "resignation" });
});

test.each<[Outcome, string]>([
  [{ kind: "win", winner: "w", reason: "checkmate" }, "1-0"],
  [{ kind: "win", winner: "b", reason: "timeout" }, "0-1"],
  [{ kind: "win", winner: "w", reason: "resignation" }, "1-0"],
  [{ kind: "draw", reason: "stalemate" }, "1/2-1/2"],
])("RULES-11: the PGN result of %o is %s", (outcome, result) => {
  expect(pgnResult(outcome)).toBe(result);
});
