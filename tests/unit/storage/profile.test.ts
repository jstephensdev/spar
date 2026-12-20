import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test } from "vitest";
import {
  MIGRATIONS,
  openGameRepository,
  SaveRefusedError,
  type Migration,
} from "../../../src/storage/gameRepository";
import type { GameRecord } from "../../../src/storage/gameRecord";
import type { PlayerProfile } from "../../../src/storage/profile";
import { SETUP } from "../rated";

// A new, empty browser database for each test.
let factory: IDBFactory;
beforeEach(() => {
  factory = new IDBFactory();
});

const open = (migrations?: readonly Migration[]) => openGameRepository({ factory, migrations });

const base = {
  ...SETUP,
  id: "a",
  startedAt: 0,
  playerColor: "w" as const,
  timeControl: { initialMs: 900_000, incrementMs: 0 },
  pgn: "1. e4 *",
  clockLeftMs: 900_000,
};
const unfinished: GameRecord = { ...base, status: "in-progress" };
const finished: GameRecord = {
  ...base,
  status: "finished",
  endedAt: 100,
  outcome: { kind: "win", winner: "b", reason: "resignation" },
};

const before: PlayerProfile = { rating: 1200, rd: 350, volatility: 0.06, gamesPlayed: 0 };
const after: PlayerProfile = {
  ...before,
  rating: 1040,
  rd: 250,
  gamesPlayed: 1,
  lastPlayedAt: 100,
};

test("STORE-02: there's no rating until one is saved", async () => {
  const games = await open();

  expect(await games.getProfile()).toBeUndefined();
});

test("STORE-02: the rating is still there when storage is opened again", async () => {
  const first = await open();
  await first.saveProfile(before);
  await first.saveProfile({ ...before, mode: "spar" });
  first.close();

  const second = await open();

  expect(await second.getProfile()).toEqual({ ...before, mode: "spar" });
});

test("STORE-02: a finished game and the new rating are saved together", async () => {
  const games = await open();
  await games.saveProfile(before);
  await games.saveGame(unfinished);

  await games.finishGame(finished, after);

  expect(await games.getGame("a")).toEqual(finished);
  expect(await games.getInProgressGame()).toBeUndefined();
  expect(await games.getProfile()).toEqual(after);
});

test("STORE-02: finishing a game a second time is refused, and the rating stays", async () => {
  const games = await open();
  await games.saveProfile(before);
  await games.finishGame(finished, after);

  await expect(games.finishGame(finished, { ...after, rating: 900 })).rejects.toThrow(
    SaveRefusedError,
  );

  expect(await games.getProfile()).toEqual(after);
});

test("STORE-02: if the rating can't be saved, the game isn't finished either", async () => {
  const games = await open();
  await games.saveProfile(before);
  await games.saveGame(unfinished);
  // A function can't be stored.
  const unstorable = { ...after, broken: () => {} } as PlayerProfile;

  await expect(games.finishGame(finished, unstorable)).rejects.toThrow("could not be cloned");

  expect(await games.getInProgressGame()).toEqual(unfinished);
  expect(await games.getProfile()).toEqual(before);
});

test("STORE-12: finishing a 1,001st game removes the oldest", async () => {
  const games = await open();
  for (let number = 1; number <= 1000; number++) {
    await games.saveGame({ ...finished, id: String(number), endedAt: number });
  }

  await games.finishGame({ ...finished, endedAt: 1001 }, after);

  expect(await games.listGames()).toHaveLength(1000);
  expect(await games.getGame("1")).toBeUndefined();
  expect(await games.getGame("a")).toBeDefined();
});

test("STORE-09: games stored before there were ratings are kept", async () => {
  // The database as milestone 4 made it.
  const old = await open(MIGRATIONS.slice(0, 1));
  await old.saveGame(finished);
  old.close();

  const upgraded = await open();

  expect(await upgraded.getGame("a")).toEqual(finished);
  expect(await upgraded.getProfile()).toBeUndefined();
  await upgraded.saveProfile(before);
  expect(await upgraded.getProfile()).toEqual(before);
});
