import { Chess, type Color } from "chess.js";
import { timeLeft } from "../game/clock";
import type { Game } from "../game/newGame";
import { gameOutcome, type Turn } from "../game/playMove";
import { pgnResult, type Outcome } from "../game/rules";
import type { GameSetup } from "../rating/ratedGame";

/** A game as it's stored (see docs/specs/storage.md). */
export type GameRecord = GameSetup & {
  id: string;
  /** Epoch milliseconds, as is `endedAt`. */
  startedAt: number;
  playerColor: Color;
  timeControl: { initialMs: number; incrementMs: number };
  /** The moves, the player's with the time left as `[%clk h:mm:ss]`. */
  pgn: string;
  /** The player's exact time left. */
  clockLeftMs: number;
} & (
    | { status: "in-progress" }
    | { status: "finished"; endedAt: number; outcome: Outcome; playerRatingAfter?: number }
  );

type Saved = GameSetup & { id: string; startedAt: number; savedAt: number };

/** What a stored game was set up with. */
export function setupOf(record: GameSetup): GameSetup {
  const { mode, playerRatingBefore, playerRdBefore, botTargetRating } = record;
  const { botRating, botRd, botPolicyId, seed } = record;
  return {
    mode,
    playerRatingBefore,
    playerRdBefore,
    botTargetRating,
    botRating,
    botRd,
    botPolicyId,
    seed,
  };
}

/** `now` is from `performance.now()`, like the clock's times. */
export function toRecord({ game, clock }: Turn, saved: Saved, now: number): GameRecord {
  const chess = new Chess();
  for (const move of game.moves) {
    chess.move(move);
    if (typeof move !== "string" && move.leftMs !== undefined) {
      chess.setComment(`[%clk ${formatClk(move.leftMs)}]`);
    }
  }
  const outcome = gameOutcome(game, chess);
  if (outcome) chess.setHeader("Result", pgnResult(outcome));

  const record = {
    ...setupOf(saved),
    id: saved.id,
    startedAt: saved.startedAt,
    playerColor: game.playerColor,
    timeControl: { initialMs: 15 * 60_000, incrementMs: 0 },
    pgn: chess.pgn(),
    clockLeftMs: timeLeft(clock, now),
  };
  return outcome
    ? { ...record, status: "finished", endedAt: saved.savedAt, outcome }
    : { ...record, status: "in-progress" };
}

/** The game and clock again. The clock isn't running until the game is resumed. */
export function fromRecord(record: GameRecord): Turn {
  const chess = new Chess();
  chess.loadPgn(record.pgn);
  // chess.js files each comment under the position its move led to.
  const comments = new Map(chess.getComments().map(({ fen, comment }) => [fen, comment]));
  const moves = chess.history({ verbose: true }).map(({ from, to, promotion, after }) => {
    const leftMs = parseClk(comments.get(after));
    return leftMs === undefined ? { from, to, promotion } : { from, to, promotion, leftMs };
  });

  const game: Game = { playerColor: record.playerColor, moves };
  const reason = record.status === "finished" ? record.outcome.reason : undefined;
  if (reason === "timeout" || reason === "resignation") game.lostBy = reason;

  return {
    game,
    // The first move is free until the player has made one (CLOCK-02).
    clock: { leftMs: record.clockLeftMs, moved: moves.some((move) => "leftMs" in move) },
  };
}

/** Hours, minutes and whole seconds, rounded up as the clock shows them. */
function formatClk(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const two = (part: number) => String(part).padStart(2, "0");
  return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

function parseClk(comment: string | undefined): number | undefined {
  const time = comment?.match(/\[%clk (\d+):(\d\d):(\d\d)\]/);
  if (!time) return undefined;
  const [hours, minutes, seconds] = time.slice(1).map(Number);
  return (hours! * 3600 + minutes! * 60 + seconds!) * 1000;
}
