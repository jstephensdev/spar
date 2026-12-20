import { expect, test } from "vitest";
import { describeOutcome, summarizeOutcome } from "../../../src/game/describeOutcome";
import type { Outcome } from "../../../src/game/rules";

test.each<[Outcome, string]>([
  [{ kind: "win", winner: "w", reason: "checkmate" }, "You win by checkmate."],
  [{ kind: "win", winner: "b", reason: "checkmate" }, "Bot wins by checkmate."],
  [{ kind: "draw", reason: "stalemate" }, "Draw by stalemate."],
  [{ kind: "draw", reason: "threefold" }, "Draw by repetition."],
  [{ kind: "draw", reason: "fifty-move" }, "Draw by the fifty-move rule."],
  [{ kind: "draw", reason: "insufficient-material" }, "Draw: not enough pieces to checkmate."],
])("RULES-13: %o reads as %s", (outcome, message) => {
  expect(describeOutcome(outcome, "w")).toBe(message);
});

test.each<[Outcome, "w" | "b", string]>([
  [{ kind: "win", winner: "b", reason: "timeout" }, "w", "Bot wins on time."],
  [{ kind: "win", winner: "w", reason: "timeout" }, "b", "Bot wins on time."],
  [{ kind: "win", winner: "b", reason: "resignation" }, "w", "You resigned. Bot wins."],
  [{ kind: "win", winner: "w", reason: "resignation" }, "b", "You resigned. Bot wins."],
])("RULES-13, RULES-11: %o, playing %s, reads as %s", (outcome, player, message) => {
  expect(describeOutcome(outcome, player)).toBe(message);
});

test("REPLAY-01: in the list, each way a game can end has a short form", () => {
  const draw = (reason: "stalemate" | "threefold" | "fifty-move" | "insufficient-material") =>
    summarizeOutcome({ kind: "draw", reason }, "w");

  expect(summarizeOutcome({ kind: "win", winner: "b", reason: "checkmate" }, "b")).toBe(
    "Won by checkmate",
  );
  expect(summarizeOutcome({ kind: "win", winner: "b", reason: "timeout" }, "w")).toBe(
    "Lost on time",
  );
  expect(draw("stalemate")).toBe("Draw by stalemate");
  expect(draw("threefold")).toBe("Draw by repetition");
  expect(draw("fifty-move")).toBe("Draw by the fifty-move rule");
  expect(draw("insufficient-material")).toBe("Draw: not enough pieces");
});
