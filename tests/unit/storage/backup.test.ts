import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { newClock } from "../../../src/game/clock";
import { playMove, resign, type Turn } from "../../../src/game/playMove";
import { BackupError, makeBackup, readBackup, toPgnFile } from "../../../src/storage/backup";
import { toRecord, type GameRecord } from "../../../src/storage/gameRecord";
import { SETUP } from "../rated";

const noon = Date.UTC(2026, 11, 19, 12);

/** 1. e4 e5, then resigned. */
function game(id: string, playerColor: "w" | "b" = "w"): GameRecord {
  let turn: Turn = { game: { playerColor, moves: [] }, clock: newClock() };
  turn = playMove(turn, { from: "e2", to: "e4" }, 0);
  turn = playMove(turn, { from: "e7", to: "e5" }, 0);
  return toRecord(resign(turn, 0), { id, startedAt: noon, savedAt: noon, ...SETUP }, 0);
}

test("STORE-05: a backup reads back as the same games", () => {
  const games = [game("a"), game("b", "b")];

  expect(readBackup(makeBackup(games))).toEqual(games);
});

const NOT_OURS = "That file isn't a Spar backup.";
const DAMAGED = "That backup is damaged, so nothing was imported.";
const file = (changes: object) =>
  JSON.stringify({ app: "spar", version: 1, games: [game("a")], ...changes });

test.each([
  ["not JSON", "1. e4 e5", NOT_OURS],
  ["another app's", JSON.stringify({ games: [] }), NOT_OURS],
  [
    "from a newer version",
    file({ version: 2 }),
    "That backup is from a newer version of Spar. Reload to update, then try again.",
  ],
  ["without its list", file({ games: "none" }), DAMAGED],
  ["holding a game with no ID", file({ games: [game("a"), { ...game("b"), id: 7 }] }), DAMAGED],
  [
    "holding a game with an illegal move",
    file({ games: [{ ...game("a"), pgn: "1. e5 *" }] }),
    DAMAGED,
  ],
  [
    "holding an unfinished game",
    file({ games: [{ ...game("a"), status: "in-progress" }] }),
    DAMAGED,
  ],
  ["holding a game with no outcome", file({ games: [{ ...game("a"), outcome: null }] }), DAMAGED],
])("STORE-16: a file %s is refused, saying why", (_, text, message) => {
  expect(() => readBackup(text)).toThrow(new BackupError(message));
});

test("STORE-07: the PGN file has every game, with who played and your clock", () => {
  const pgn = toPgnFile([game("a"), game("b", "b")]);

  const [first, second] = pgn.trim().split(/\n\n(?=\[Event )/);
  expect(first).toContain('[Event "Spar"]');
  expect(first).toContain('[Date "2026.12.19"]');
  expect(first).toContain('[White "You"]');
  expect(first).toContain('[Black "Spar bot"]');
  expect(first).toContain('[Result "0-1"]');
  expect(first).toContain("1. e4 {[%clk 0:15:00]} e5 0-1");
  expect(second).toContain('[White "Spar bot"]');
  expect(second).toContain('[Black "You"]');
  // Each one opens on its own in other chess tools.
  for (const part of [first!, second!]) expect(() => new Chess().loadPgn(part)).not.toThrow();
});
