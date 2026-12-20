import { createHash } from "node:crypto";
import type { Match } from "./schedule";

/**
 * The file a match's result belongs in. Results are only reused while the games
 * would be played the same way: `bot` describes how the bot plays, and only
 * Stockfish's games depend on how long it gets for a move.
 */
export function resultsFile(match: Match, setup: { bot: string; anchorMs: number }): string {
  const anchored = [match.white, match.black].some((player) => player.startsWith("stockfish"));
  const how = anchored ? `${setup.bot} ${setup.anchorMs}` : setup.bot;
  const hash = createHash("sha1").update(how).digest("hex").slice(0, 8);
  return `${anchored ? "stockfish" : "bots"}-${hash}.jsonl`;
}
