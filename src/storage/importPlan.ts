import type { GameRecord } from "./gameRecord";

/** Finished games kept (STORE-12). */
export const MAX_FINISHED = 1000;

export type ImportResult = { imported: number; skipped: number; removed: number };

/**
 * What importing these games would do: skip the stored ones (STORE-06), and keep
 * the newest 1,000 (STORE-14). A game in progress counts toward them, so that
 * finishing it removes nothing without a warning.
 */
export function planImport(
  stored: readonly GameRecord[],
  current: GameRecord | undefined,
  incoming: readonly GameRecord[],
) {
  const known = new Set([...stored, ...(current ? [current] : [])].map((game) => game.id));
  const fresh = incoming.filter((game) => {
    if (known.has(game.id)) return false;
    known.add(game.id);
    return true;
  });

  const endedAt = (game: GameRecord) => (game.status === "finished" ? game.endedAt : 0);
  const oldestFirst = [...stored, ...fresh].sort((a, b) => endedAt(a) - endedAt(b));
  const room = MAX_FINISHED - (current ? 1 : 0);
  // Nothing new means nothing has to make way.
  const over = fresh.length ? Math.max(0, oldestFirst.length - room) : 0;
  const dropped = new Set(oldestFirst.slice(0, over).map((game) => game.id));

  const add = fresh.filter((game) => !dropped.has(game.id));
  const result: ImportResult = {
    imported: add.length,
    skipped: incoming.length - fresh.length,
    removed: over,
  };
  return { add, remove: stored.filter((game) => dropped.has(game.id)), result };
}
