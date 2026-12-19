import { endTurn, startTurn, timeLeft, type Clock } from "./clock";
import type { Game } from "./newGame";
import { lossOf, outcomeOf, replay, type Outcome } from "./rules";

export type Turn = { game: Game; clock: Clock };

/** How the game ended, on the board or off it, or undefined while it's going. */
export function gameOutcome(game: Game, chess = replay(game.moves)): Outcome | undefined {
  return game.lostBy ? lossOf(game.playerColor, game.lostBy) : outcomeOf(chess);
}

/**
 * The turn once the player's time has reached zero (CLOCK-05), or the same turn
 * if it hasn't.
 */
export function timeOut(turn: Turn, now: number): Turn {
  const { game, clock } = turn;
  if (game.lostBy || timeLeft(clock, now) > 0) return turn;
  return { game: { ...game, lostBy: "timeout" }, clock: endTurn(clock, now) };
}

/** The turn once the player has resigned (RULES-08), on either side's turn. */
export function resign(turn: Turn, now: number): Turn {
  const checked = timeOut(turn, now);
  if (gameOutcome(checked.game)) return checked;
  const { game, clock } = checked;
  return { game: { ...game, lostBy: "resignation" }, clock: endTurn(clock, now) };
}

/**
 * The game and the player's clock once the side to move has made this move, at
 * `now` milliseconds. The player's moves record the time left (CLOCK-11). A move
 * that comes after the time ran out isn't made (CLOCK-07, RULES-12).
 */
export function playMove(
  turn: Turn,
  move: { from: string; to: string; promotion?: string },
  now: number,
): Turn {
  const checked = timeOut(turn, now);
  if (checked.game.lostBy) return checked;

  const { game, clock } = checked;
  const chess = replay(game.moves);
  const playersMove = chess.turn() === game.playerColor;
  chess.move(move);

  if (playersMove) {
    const stopped = endTurn(clock, now);
    const recorded = { ...move, leftMs: stopped.leftMs };
    return { game: { ...game, moves: [...game.moves, recorded] }, clock: stopped };
  }
  return {
    game: { ...game, moves: [...game.moves, move] },
    // The bot's move hands over to the player, unless it ended the game.
    clock: outcomeOf(chess) ? clock : startTurn(clock, now),
  };
}
