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

test.each<[Outcome, "w" | "b", string]>([
  [{ kind: "win", winner: "b", reason: "timeout" }, "w", "Bot wins on time."],
  [{ kind: "win", winner: "w", reason: "timeout" }, "b", "Bot wins on time."],
  [{ kind: "win", winner: "b", reason: "resignation" }, "w", "You resigned. Bot wins."],
  [{ kind: "win", winner: "w", reason: "resignation" }, "b", "You resigned. Bot wins."],
])("RULES-13, RULES-11: %o, playing %s, reads as %s", (outcome, player, message) => {
  expect(describeOutcome(outcome, player)).toBe(message);
});
