import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import {
  MIGRATIONS,
  openGameRepository,
  SaveRefusedError,
  type Migration,
} from "../../../src/storage/gameRepository";
import type { GameRecord } from "../../../src/storage/gameRecord";
import { SETUP } from "../rated";

// A new, empty browser database for each test.
let factory: IDBFactory;
beforeEach(() => {
  factory = new IDBFactory();
});

const open = (options: { migrations?: Migration[]; onBlocked?: () => void } = {}) =>
  openGameRepository({ factory, ...options });

const base = {
  ...SETUP,
  playerColor: "w" as const,
  timeControl: { initialMs: 900_000, incrementMs: 0 },
  pgn: "1. e4 *",
  clockLeftMs: 900_000,
};

const unfinished = (id: string): GameRecord => ({
  ...base,
  id,
  startedAt: 0,
  status: "in-progress",
});

const finished = (id: string, endedAt: number): GameRecord => ({
  ...base,
  id,
  startedAt: 0,
  status: "finished",
  endedAt,
  outcome: { kind: "win", winner: "b", reason: "resignation" },
});

// A later version that changes nothing, to try out upgrading.
const nextVersion: Migration[] = [...MIGRATIONS, () => {}];

const ids = (games: GameRecord[]) => games.map((game) => game.id);

test("STORE-02: a saved game is still there when storage is opened again", async () => {
  const first = await open();
  await first.saveGame(finished("a", 100));
  first.close();

  const second = await open();

  expect(await second.getGame("a")).toEqual(finished("a", 100));
  expect(await second.getGame("missing")).toBeUndefined();
});

test("STORE-04: finished games are listed newest first, without the unfinished one", async () => {
  const games = await open();
  await games.saveGame(finished("middle", 200));
  await games.saveGame(finished("newest", 300));
  await games.saveGame(finished("oldest", 100));
  await games.saveGame(unfinished("now"));

  expect(ids(await games.listGames())).toEqual(["newest", "middle", "oldest"]);
});

test("STORE-03: the game in progress can be found, and saved again", async () => {
  const games = await open();
  expect(await games.getInProgressGame()).toBeUndefined();

  await games.saveGame(unfinished("a"));
  await games.saveGame({ ...unfinished("a"), pgn: "1. e4 e5 *" });

  expect(await games.getInProgressGame()).toEqual({ ...unfinished("a"), pgn: "1. e4 e5 *" });
});

test("STORE-03: finishing the game leaves none in progress", async () => {
  const games = await open();
  await games.saveGame(unfinished("a"));

  await games.saveGame(finished("a", 100));

  expect(await games.getInProgressGame()).toBeUndefined();
  expect(ids(await games.listGames())).toEqual(["a"]);
});

test("STORE-03, STORE-15: a second game in progress is refused", async () => {
  const games = await open();
  await games.saveGame(unfinished("first"));

  await expect(games.saveGame(unfinished("second"))).rejects.toThrow(SaveRefusedError);

  expect(await games.getGame("second")).toBeUndefined();
  expect((await games.getInProgressGame())?.id).toBe("first");
});

test("STORE-15: a finished game can't go back to being in progress", async () => {
  const games = await open();
  await games.saveGame(finished("a", 100));

  await expect(games.saveGame(unfinished("a"))).rejects.toThrow(SaveRefusedError);

  expect(await games.getGame("a")).toEqual(finished("a", 100));
});

/** Stores games "1" to "1000", ended in that order. */
async function fill(games: Awaited<ReturnType<typeof open>>) {
  for (let number = 1; number <= 1000; number++) {
    await games.saveGame(finished(String(number), number));
  }
}

test("STORE-12: the 1,001st finished game removes the oldest", async () => {
  const games = await open();
  await fill(games);
  await games.saveGame(unfinished("now"));
  expect(await games.listGames()).toHaveLength(1000);

  await games.saveGame(finished("now", 1001));

  const listed = ids(await games.listGames());
  expect(listed).toHaveLength(1000);
  expect(listed[0]).toBe("now");
  expect(await games.getGame("1")).toBeUndefined();
  expect(await games.getGame("2")).toBeDefined();
});

test("STORE-12: saving a stored or unfinished game removes nothing", async () => {
  const games = await open();
  await fill(games);

  await games.saveGame(finished("500", 500));
  await games.saveGame(unfinished("now"));

  expect(await games.getGame("1")).toBeDefined();
});

test("STORE-09: an upgrade keeps the stored games", async () => {
  const old = await open();
  await old.saveGame(finished("a", 100));
  await old.saveGame(unfinished("b"));
  old.close();

  const upgraded = await open({ migrations: nextVersion });

  expect(await upgraded.getGame("a")).toEqual(finished("a", 100));
  expect(await upgraded.getInProgressGame()).toEqual(unfinished("b"));
});

test("STORE-10: an upgrade blocked by another tab says so, and finishes once it closes", async () => {
  (await open()).close();
  // A tab that doesn't let go of the database.
  const otherTab = await new Promise<IDBDatabase>((resolve) => {
    const request = factory.open("spar");
    request.onsuccess = () => resolve(request.result);
  });
  const onBlocked = vi.fn();

  const opening = open({ migrations: nextVersion, onBlocked });
  await vi.waitFor(() => expect(onBlocked).toHaveBeenCalled());
  otherTab.close();

  await expect(opening).resolves.toBeDefined();
});

test("STORE-10: an older tab of Spar lets go, so it doesn't block the upgrade", async () => {
  await open();
  const onBlocked = vi.fn();

  await open({ migrations: nextVersion, onBlocked });

  expect(onBlocked).not.toHaveBeenCalled();
});

test("BOT-12: a game can be deleted", async () => {
  const games = await open();
  await games.saveGame(unfinished("a"));

  await games.deleteGame("a");

  expect(await games.getGame("a")).toBeUndefined();
  expect(await games.getInProgressGame()).toBeUndefined();
});

test("STORE-06: importing adds new games and skips stored ones", async () => {
  const games = await open();
  await games.saveGame(finished("a", 100));
  await games.saveGame(unfinished("now"));

  const result = await games.importGames([finished("a", 999), finished("b", 200)]);

  expect(result).toEqual({ imported: 1, skipped: 1, removed: 0 });
  expect(await games.getGame("a")).toEqual(finished("a", 100));
  expect(ids(await games.listGames())).toEqual(["b", "a"]);
  expect((await games.getInProgressGame())?.id).toBe("now");
});

test("STORE-12, STORE-14: an import past 1,000 keeps the newest, and counts the rest", async () => {
  const games = await open();
  await fill(games);

  // One older than everything stored, and one newer.
  const result = await games.importGames([finished("old", 0), finished("new", 2000)]);

  expect(result).toEqual({ imported: 1, skipped: 0, removed: 2 });
  expect(await games.listGames()).toHaveLength(1000);
  expect(await games.getGame("new")).toBeDefined();
  expect(await games.getGame("old")).toBeUndefined();
  expect(await games.getGame("1")).toBeUndefined();
});

test("STORE-14: an unfinished game counts toward the 1,000 during an import", async () => {
  const games = await open();
  for (let number = 1; number <= 999; number++) {
    await games.saveGame(finished(String(number), number));
  }
  await games.saveGame(unfinished("now"));

  const result = await games.importGames([finished("new", 2000)]);

  // So that finishing it removes nothing without a warning.
  expect(result).toEqual({ imported: 1, skipped: 0, removed: 1 });
  expect(await games.listGames()).toHaveLength(999);
  expect(await games.getGame("1")).toBeUndefined();
});

const rated = (rating: number) => ({ rating, rd: 90, volatility: 0.06, gamesPlayed: 12 });

test("STORE-17: importing with a profile replaces the stored one", async () => {
  const games = await open();
  await games.saveProfile(rated(1800));
  await games.saveGame(finished("a", 100));

  // Even when every game is stored already.
  await games.importGames([finished("a", 100)], rated(1100));

  expect(await games.getProfile()).toEqual(rated(1100));
});

test("STORE-17: the games and the profile are imported together or not at all", async () => {
  const games = await open();
  await games.saveProfile(rated(1800));
  // A function can't be stored.
  const broken = { ...rated(1100), mode: (() => {}) as never };

  await expect(games.importGames([finished("a", 100)], broken)).rejects.toThrow();

  expect(await games.getGame("a")).toBeUndefined();
  expect(await games.getProfile()).toEqual(rated(1800));
});
