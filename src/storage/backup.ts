import { Chess } from "chess.js";
import { fromRecord, setupOf, type GameRecord } from "./gameRecord";
import { MAX_FINISHED } from "./importPlan";
import type { Mode, PlayerProfile } from "./profile";

/** Why a file can't be imported, in words for the player (STORE-16). */
export class BackupError extends Error {}

/** Version 2 added ratings. */
const VERSION = 2;
const NOT_OURS = "That file isn't a Spar backup.";
const OLDER = "That backup is from an older version of Spar, so it can't be restored.";
const NEWER = "That backup is from a newer version of Spar. Reload to update, then try again.";
const TOO_BIG = "That file is too big to be a Spar backup.";
const DAMAGED = "That backup is damaged, so nothing was imported.";

/** Far more than 1,000 games take up, so a bigger file isn't a backup. */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

/** Said for a file over the limit, before it's read. */
export const BACKUP_TOO_BIG = TOO_BIG;

export type Backup = { games: GameRecord[]; profile: PlayerProfile };

/** Every game, and the player's rating, in one file (STORE-05). */
export function makeBackup(games: readonly GameRecord[], profile: PlayerProfile): string {
  return JSON.stringify({ app: "spar", version: VERSION, profile, games });
}

/** What's in a backup, all of it checked, or nothing at all. */
export function readBackup(text: string): Backup {
  if (text.length > MAX_BACKUP_BYTES) throw new BackupError(TOO_BIG);
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError(NOT_OURS);
  }
  if (!isObject(file) || file.app !== "spar") throw new BackupError(NOT_OURS);
  if (typeof file.version === "number" && file.version > VERSION) throw new BackupError(NEWER);
  if (typeof file.version === "number" && file.version < VERSION) throw new BackupError(OLDER);
  const { version, games, profile } = file;
  if (version !== VERSION || !Array.isArray(games) || games.length > MAX_FINISHED) {
    throw new BackupError(DAMAGED);
  }
  if (!games.every(isFinishedGame)) {
    throw new BackupError(DAMAGED);
  }
  if (!isProfile(profile)) throw new BackupError(DAMAGED);
  // Only the fields Spar keeps, whatever else the file carries.
  return { games: games.map(keepKnown), profile: keepProfile(profile) };
}

function keepProfile({ rating, rd, volatility, gamesPlayed, mode, lastPlayedAt }: PlayerProfile) {
  const kept: PlayerProfile = { rating, rd, volatility, gamesPlayed };
  if (mode !== undefined) kept.mode = mode;
  if (lastPlayedAt !== undefined) kept.lastPlayedAt = lastPlayedAt;
  return kept;
}

function keepKnown(game: GameRecord): GameRecord {
  if (game.status !== "finished") return game;
  const { outcome } = game;
  const kept: GameRecord = {
    ...setupOf(game),
    id: game.id,
    startedAt: game.startedAt,
    playerColor: game.playerColor,
    timeControl: {
      initialMs: game.timeControl.initialMs,
      incrementMs: game.timeControl.incrementMs,
    },
    pgn: game.pgn,
    clockLeftMs: game.clockLeftMs,
    status: "finished",
    endedAt: game.endedAt,
    outcome:
      outcome.kind === "draw"
        ? { kind: "draw", reason: outcome.reason }
        : { kind: "win", winner: outcome.winner, reason: outcome.reason },
  };
  if (game.playerRatingAfter !== undefined) kept.playerRatingAfter = game.playerRatingAfter;
  return kept;
}

/** Every game as PGN, for other chess tools (STORE-07). */
export function toPgnFile(games: readonly GameRecord[]): string {
  return games.map((game) => `${toPgn(game)}\n`).join("\n");
}

function toPgn(record: GameRecord): string {
  const chess = new Chess();
  chess.loadPgn(record.pgn);
  const white = record.playerColor === "w";
  chess.setHeader("Event", "Spar");
  chess.setHeader("Date", fileDate(record.startedAt).replaceAll("-", "."));
  chess.setHeader("White", white ? "You" : "Spar bot");
  chess.setHeader("Black", white ? "Spar bot" : "You");
  return chess.pgn();
}

/** The local date, as 2026-12-19. */
export function fileDate(time: number): string {
  const date = new Date(time);
  const two = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const REASONS: Record<string, readonly unknown[]> = {
  win: ["checkmate", "timeout", "resignation"],
  draw: ["stalemate", "threefold", "fifty-move", "insufficient-material"],
};

const MODES: readonly Mode[] = ["warmup", "spar", "challenge"];
const isMode = (value: unknown) => MODES.includes(value as Mode);

function isProfile(profile: unknown): profile is PlayerProfile {
  if (!isObject(profile)) return false;
  const { rating, rd, volatility, gamesPlayed, mode, lastPlayedAt } = profile;
  return (
    [rating, rd, volatility, gamesPlayed].every(Number.isFinite) &&
    (mode === undefined || isMode(mode)) &&
    (lastPlayedAt === undefined || Number.isFinite(lastPlayedAt))
  );
}

function isFinishedGame(game: unknown): game is GameRecord {
  if (!isObject(game) || !isObject(game.outcome) || !isObject(game.timeControl)) return false;
  const { outcome, timeControl } = game;
  const numbers = [
    game.startedAt,
    game.endedAt,
    game.clockLeftMs,
    timeControl.initialMs,
    timeControl.incrementMs,
    game.playerRatingBefore,
    game.playerRdBefore,
    game.botTargetRating,
    game.botRating,
    game.botRd,
    game.seed,
  ];
  const valid =
    typeof game.id === "string" &&
    typeof game.pgn === "string" &&
    typeof game.botPolicyId === "string" &&
    isMode(game.mode) &&
    (game.playerRatingAfter === undefined || Number.isFinite(game.playerRatingAfter)) &&
    game.status === "finished" &&
    (game.playerColor === "w" || game.playerColor === "b") &&
    numbers.every(Number.isFinite) &&
    REASONS[String(outcome.kind)]?.includes(outcome.reason) === true &&
    (outcome.kind === "draw" || outcome.winner === "w" || outcome.winner === "b");
  if (!valid) return false;
  try {
    fromRecord(game as GameRecord); // Throws on a move that can't be made.
    return true;
  } catch {
    return false;
  }
}
