import { Chess } from "chess.js";
import { fromRecord, type GameRecord } from "./gameRecord";

/** Why a file can't be imported, in words for the player (STORE-16). */
export class BackupError extends Error {}

const VERSION = 1;
const NOT_OURS = "That file isn't a Spar backup.";
const NEWER = "That backup is from a newer version of Spar. Reload to update, then try again.";
const DAMAGED = "That backup is damaged, so nothing was imported.";

/** Every game in one file (STORE-05). */
export function makeBackup(games: readonly GameRecord[]): string {
  return JSON.stringify({ app: "spar", version: VERSION, games });
}

/** The games in a backup, all of them checked, or none at all. */
export function readBackup(text: string): GameRecord[] {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError(NOT_OURS);
  }
  if (!isObject(file) || file.app !== "spar") throw new BackupError(NOT_OURS);
  if (typeof file.version === "number" && file.version > VERSION) throw new BackupError(NEWER);
  if (file.version !== VERSION || !Array.isArray(file.games) || !file.games.every(isFinishedGame)) {
    throw new BackupError(DAMAGED);
  }
  return file.games;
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

function isFinishedGame(game: unknown): game is GameRecord {
  if (!isObject(game) || !isObject(game.outcome) || !isObject(game.timeControl)) return false;
  const { outcome, timeControl } = game;
  const numbers = [
    game.startedAt,
    game.endedAt,
    game.clockLeftMs,
    timeControl.initialMs,
    timeControl.incrementMs,
  ];
  const valid =
    typeof game.id === "string" &&
    typeof game.pgn === "string" &&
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
