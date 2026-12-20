import type { GameRecord } from "./gameRecord";
import { MAX_FINISHED, planImport, type ImportResult } from "./importPlan";
import type { PlayerProfile } from "./profile";

export type GameRepository = {
  saveGame: (game: GameRecord) => Promise<void>;
  getGame: (id: string) => Promise<GameRecord | undefined>;
  /** Finished games, newest first. */
  listGames: () => Promise<GameRecord[]>;
  getInProgressGame: () => Promise<GameRecord | undefined>;
  deleteGame: (id: string) => Promise<void>;
  getProfile: () => Promise<PlayerProfile | undefined>;
  saveProfile: (profile: PlayerProfile) => Promise<void>;
  /** Saves a finished game and the new rating together, once (STORE-02). */
  finishGame: (game: GameRecord, profile: PlayerProfile) => Promise<void>;
  /** What importing these would do, without doing it. */
  previewImport: (games: GameRecord[]) => Promise<ImportResult>;
  /**
   * Adds the games that aren't stored, and replaces the profile if one is given,
   * all or nothing (STORE-17).
   */
  importGames: (games: GameRecord[], profile?: PlayerProfile) => Promise<ImportResult>;
  close: () => void;
};

/** A save that would leave two games in progress, or undo a finished one (STORE-15). */
export class SaveRefusedError extends Error {}

/** One step of the database's layout. `upgrade` is for reaching into existing data. */
export type Migration = (db: IDBDatabase, upgrade: IDBTransaction) => void;

/** One for each version, in order. Add to the end, and never edit an old one. */
export const MIGRATIONS: readonly Migration[] = [
  (db) => {
    const games = db.createObjectStore("games", { keyPath: "id" });
    // Only finished games have `endedAt`, so only they are in this index.
    games.createIndex("endedAt", "endedAt");
    games.createIndex("status", "status");
  },
  // Holds the one profile.
  (db) => {
    db.createObjectStore("profile");
  },
];

/** The one record in the profile store. */
const PROFILE_KEY = "me";

type Options = {
  factory?: IDBFactory;
  migrations?: readonly Migration[];
  /** Called when another tab is holding up an upgrade (STORE-10). */
  onBlocked?: () => void;
};

export async function openGameRepository({
  factory = indexedDB,
  migrations = MIGRATIONS,
  onBlocked,
}: Options = {}): Promise<GameRepository> {
  const opening = factory.open("spar", migrations.length);
  opening.onupgradeneeded = ({ oldVersion }) => {
    for (const migrate of migrations.slice(oldVersion)) {
      migrate(opening.result, opening.transaction!);
    }
  };
  if (onBlocked) opening.onblocked = onBlocked;
  const db = await result(opening);
  // Lets a newer version of Spar, in another tab, upgrade the database.
  db.onversionchange = () => db.close();

  const games = (mode: IDBTransactionMode = "readonly") =>
    db.transaction("games", mode).objectStore("games");
  const profiles = (mode: IDBTransactionMode = "readonly") =>
    db.transaction("profile", mode).objectStore("profile");

  /** Plans an import against what's in this store. */
  async function plan(store: IDBObjectStore, incoming: GameRecord[]) {
    const stored = result<GameRecord[]>(store.index("endedAt").getAll());
    const current = result<GameRecord | undefined>(store.index("status").get("in-progress"));
    // Both are asked for before either is awaited, to keep the transaction open.
    return planImport(...(await Promise.all([stored, current])), incoming);
  }

  return {
    async previewImport(incoming) {
      return (await plan(games(), incoming)).result;
    },
    async importGames(incoming, profile) {
      const transaction = db.transaction(["games", "profile"], "readwrite");
      const done = complete(transaction);
      const store = transaction.objectStore("games");
      const { add, remove, result: counts } = await plan(store, incoming);
      try {
        for (const game of remove) store.delete(game.id);
        for (const game of add) store.put(game);
        if (profile) transaction.objectStore("profile").put(profile, PROFILE_KEY);
      } catch (error) {
        // Or some of it would be stored.
        transaction.abort();
        throw error;
      }
      await done;
      return counts;
    },
    async saveGame(game) {
      // One transaction, so nothing can change between the checks and the write.
      // Only requests may be awaited inside it, or it commits early.
      const store = games("readwrite");
      const done = complete(store.transaction);

      if (game.status === "in-progress") {
        const stored: GameRecord | undefined = await result(store.get(game.id));
        const current = await result(store.index("status").getKey("in-progress"));
        if (stored?.status === "finished") {
          throw new SaveRefusedError("This game has already finished");
        }
        if (current !== undefined && current !== game.id) {
          throw new SaveRefusedError("Another game is in progress");
        }
      }
      await result(store.put(game));
      await removeOldest(store);
      await done;
    },

    getGame: (id) => result(games().get(id)),
    async listGames() {
      const oldestFirst: GameRecord[] = await result(games().index("endedAt").getAll());
      return oldestFirst.reverse();
    },
    getInProgressGame: () => result(games().index("status").get("in-progress")),
    async deleteGame(id) {
      const store = games("readwrite");
      const done = complete(store.transaction);
      store.delete(id);
      await done;
    },
    getProfile: () => result(profiles().get(PROFILE_KEY)),
    async saveProfile(profile) {
      const store = profiles("readwrite");
      const done = complete(store.transaction);
      store.put(profile, PROFILE_KEY);
      await done;
    },
    async finishGame(game, profile) {
      const transaction = db.transaction(["games", "profile"], "readwrite");
      const done = complete(transaction);
      const store = transaction.objectStore("games");
      // Looked at inside the transaction, so another tab can't finish it too.
      const stored: GameRecord | undefined = await result(store.get(game.id));
      if (stored?.status === "finished") {
        throw new SaveRefusedError("This game has already finished");
      }
      try {
        store.put(game);
        transaction.objectStore("profile").put(profile, PROFILE_KEY);
      } catch (error) {
        // Or the game would be saved without the rating.
        transaction.abort();
        throw error;
      }
      await removeOldest(store);
      await done;
    },
    close: () => db.close(),
  };
}

/** Drops the oldest finished games past the limit (STORE-12). */
async function removeOldest(games: IDBObjectStore) {
  const byEnd = games.index("endedAt");
  const extra = (await result(byEnd.count())) - MAX_FINISHED;
  if (extra > 0) {
    const oldest = await result(byEnd.getAllKeys(null, extra));
    for (const id of oldest) games.delete(id);
  }
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Resolves once everything in the transaction is safely stored. */
function complete(transaction: IDBTransaction): Promise<void> {
  const done = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    // Such as when storage is full.
    transaction.onabort = () => reject(transaction.error);
  });
  // A failed request is reported first, so this mustn't count as unhandled.
  done.catch(() => {});
  return done;
}
