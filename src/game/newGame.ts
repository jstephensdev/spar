import type { Color } from "chess.js";
import type { MoveRequest } from "./rules";

export type Game = { playerColor: Color; moves: readonly MoveRequest[] };

/**
 * A game ready to play (FLOW-03). The player gets the other color from their
 * previous game, and a random one for their first (RULES-01). `random` is
 * passed in so tests can choose the result.
 */
export function newGame(previous?: Game, random: () => number = Math.random): Game {
  const randomColor = () => (random() < 0.5 ? "w" : "b");
  const otherColor = (color: Color) => (color === "w" ? "b" : "w");

  return {
    playerColor: previous ? otherColor(previous.playerColor) : randomColor(),
    moves: [],
  };
}
