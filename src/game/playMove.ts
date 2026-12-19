import { endTurn, startTurn, type Clock } from "./clock";
import type { Game } from "./newGame";
import { outcomeOf, replay } from "./rules";

export type Turn = { game: Game; clock: Clock };

/**
 * The game and the player's clock once the side to move has made this move, at
 * `now` milliseconds. The player's moves record the time left (CLOCK-11).
 */
export function playMove(
  { game, clock }: Turn,
  move: { from: string; to: string; promotion?: string },
  now: number,
): Turn {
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
