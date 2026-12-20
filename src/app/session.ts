import { startTurn } from "../game/clock";
import type { Turn } from "../game/playMove";
import { replay } from "../game/rules";
import type { GameSetup } from "../rating/ratedGame";

/** A game to show on Play, and what it's stored as. */
export type Session = { id: string; startedAt: number; setup: GameSetup; turn: Turn };

export function newSession(turn: Turn, setup: GameSetup): Session {
  return { id: crypto.randomUUID(), startedAt: Date.now(), setup, turn };
}

/** The turn carried on, with the clock running again if it's the player's (CLOCK-10). */
export function resumeTurn({ game, clock }: Turn, now: number): Turn {
  const playersTurn = replay(game.moves).turn() === game.playerColor;
  return { game, clock: playersTurn ? startTurn(clock, now) : clock };
}

/**
 * Keeps the game in hand while another screen is showing, so that going forward
 * to Play again finds it as it was left.
 */
export function createSessionHolder() {
  let held: Session | undefined;
  return {
    get: () => held,
    set: (session: Session | undefined) => {
      held = session;
    },
  };
}
