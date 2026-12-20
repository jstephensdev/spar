import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { newClock } from "../../../src/game/clock";
import { playMove, resign, type Turn } from "../../../src/game/playMove";
import {
  BackupError,
  MAX_BACKUP_BYTES,
  makeBackup,
  readBackup,
  toPgnFile,
} from "../../../src/storage/backup";
import { toRecord, type GameRecord } from "../../../src/storage/gameRecord";
import type { PlayerProfile } from "../../../src/storage/profile";
import { SETUP } from "../rated";

const noon = Date.UTC(2026, 11, 19, 12);

/** 1. e4 e5, then resigned. */
function game(id: string, playerColor: "w" | "b" = "w"): GameRecord {
  let turn: Turn = { game: { playerColor, moves: [] }, clock: newClock() };
  turn = playMove(turn, { from: "e2", to: "e4" }, 0);
  turn = playMove(turn, { from: "e7", to: "e5" }, 0);
  return toRecord(resign(turn, 0), { id, startedAt: noon, savedAt: noon, ...SETUP }, 0);
}

const profile: PlayerProfile = {
  rating: 1450.5,
  rd: 90,
  volatility: 0.06,
  gamesPlayed: 12,
  mode: "challenge",
  lastPlayedAt: noon,
};

test("STORE-05: a backup reads back as the same games, rating and difficulty", () => {
  const games = [game("a"), game("b", "b")];

  const text = makeBackup(games, profile);

  expect(JSON.parse(text).version).toBe(2);
  expect(readBackup(text)).toEqual({ games, profile });
});

const NOT_OURS = "That file isn't a Spar backup.";
const DAMAGED = "That backup is damaged, so nothing was imported.";
const file = (changes: object) =>
  JSON.stringify({ app: "spar", version: 2, profile, games: [game("a")], ...changes });

test.each([
  ["not JSON", "1. e4 e5", NOT_OURS],
  ["another app's", JSON.stringify({ games: [] }), NOT_OURS],
  [
    "from before ratings were kept",
    file({ version: 1, profile: undefined }),
    "That backup is from an older version of Spar, so it can't be restored.",
  ],
  [
    "from a newer version",
    file({ version: 3 }),
    "That backup is from a newer version of Spar. Reload to update, then try again.",
  ],
  ["without its list", file({ games: "none" }), DAMAGED],
  ["without a rating", file({ profile: undefined }), DAMAGED],
  ["with a rating that isn't a number", file({ profile: { ...profile, rating: "high" } }), DAMAGED],
  ["with an unknown difficulty", file({ profile: { ...profile, mode: "easy" } }), DAMAGED],
  [
    "holding a game without its ratings",
    file({ games: [{ ...game("a"), botRating: undefined }] }),
    DAMAGED,
  ],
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

test("STORE-16: a file too big to be a backup is refused, saying why", () => {
  const text = file({ padding: "x".repeat(MAX_BACKUP_BYTES) });

  expect(() => readBackup(text)).toThrow(
    new BackupError("That file is too big to be a Spar backup."),
  );
});

test("STORE-16: a backup with more than 1,000 games is refused", () => {
  const games = Array.from({ length: 1001 }, (_, index) => game(`g${index}`));

  expect(() => readBackup(file({ games }))).toThrow(new BackupError(DAMAGED));
});

test("STORE-16: only the fields Spar keeps are imported", () => {
  const extra = {
    ...game("a"),
    injected: "<b>x</b>",
    timeControl: { initialMs: 1, incrementMs: 0, x: 1 },
  };
  const text = file({ games: [extra], profile: { ...profile, extra: true }, extra: 1 });

  const backup = readBackup(text);

  expect(backup.games[0]!).not.toHaveProperty("injected");
  expect(backup.games[0]!.timeControl).toEqual({ initialMs: 1, incrementMs: 0 });
  expect(backup.profile).toEqual(profile);
});
