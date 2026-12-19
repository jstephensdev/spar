import { expect, test } from "vitest";
import { describeOutcome } from "../../../src/game/describeOutcome";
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
