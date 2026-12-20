import type { Chess, Move } from "chess.js";
import type { BotPolicy } from "./botPolicy";
import { seededRandom } from "./random";

/** The bot never moves faster than this (BOT-02). */
const MIN_MOVE_MS = 500;

type Options = {
  /** The strength this game's bot plays at. */
  targetRating: number;
  /** The game's seed (BOT-07). */
  seed: number;
  /** Where illegal suggestions are noted. The player sees nothing (RULES-10). */
  warn?: (...data: unknown[]) => void;
};

/**
 * The bot's next move: always a legal one, and never instant. It fails if the
 * policy fails, so that the player can be told (BOT-12).
 */
export async function chooseBotMove(
  chess: Chess,
  policy: BotPolicy,
  { targetRating, seed, warn = console.warn }: Options,
): Promise<Move> {
  const started = Date.now();
  const legal = chess.moves({ verbose: true });
  const moves = chess.history({ verbose: true }).map((played) => played.lan);
  const rng = seededRandom(seed, moves.length);
  // With only one legal move there's nothing to think about (BOT-03).
  let move = legal.length === 1 ? legal[0] : undefined;
  let thinkMs = MIN_MOVE_MS;

  // Ask, and ask once more if the suggestion is illegal (RULES-10).
  for (let attempt = 1; !move && attempt <= 2; attempt++) {
    const choice = await policy.chooseMove({ moves, targetRating, rng });
    thinkMs = Math.max(choice.thinkMs, MIN_MOVE_MS);
    move = legal.find((candidate) => candidate.lan === choice.move);
    if (!move) warn(`${policy.id} suggested an illegal move: ${choice.move}`);
  }

  await new Promise((resolve) => setTimeout(resolve, thinkMs - (Date.now() - started)));
  return move ?? legal[0]!;
}
