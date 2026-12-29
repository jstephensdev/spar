import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../../../src/app/App";
import { newClock } from "../../../src/game/clock";
import { playMove, resign, type Turn } from "../../../src/game/playMove";
import { toRecord, type GameRecord } from "../../../src/storage/gameRecord";
import { openGameRepository } from "../../../src/storage/gameRepository";
import type { PlayerProfile } from "../../../src/storage/profile";
import { seedProfile } from "../seedProfile";
import { SETUP } from "../rated";

let factory: IDBFactory;
/** The files Spar has offered for download. */
let downloads: { name: string; file: Blob }[];
beforeEach(async () => {
  factory = new IDBFactory();
  await seedProfile(factory);
  downloads = [];
  let file: Blob;
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    file = blob as Blob;
    return "blob:spar";
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    // Ordinary links are followed as usual.
    if (this.download) downloads.push({ name: this.download, file });
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const textOf = (file: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(file);
  });

function game(id: string, endedAt: number): GameRecord {
  let turn: Turn = { game: { playerColor: "w", moves: [] }, clock: newClock() };
  turn = playMove(turn, { from: "e2", to: "e4" }, 0);
  return toRecord(resign(turn, 0), { id, startedAt: 0, savedAt: endedAt, ...SETUP }, 0);
}

function unfinished(id: string): GameRecord {
  const turn: Turn = { game: { playerColor: "w", moves: [] }, clock: newClock() };
  const first = playMove(turn, { from: "e2", to: "e4" }, 0);
  return toRecord(first, { id, startedAt: 0, savedAt: 0, ...SETUP }, 0);
}

/** As it's in a backup: the rating the tests start with, unless said otherwise. */
const rated = (changes: Partial<PlayerProfile> = {}): PlayerProfile => ({
  rating: 1200,
  rd: 350,
  volatility: 0.06,
  gamesPlayed: 0,
  ...changes,
});

const backupWith = (profile: PlayerProfile, ...games: GameRecord[]) =>
  new File([JSON.stringify({ app: "spar", version: 2, profile, games })], "backup.json");
const backup = (...games: GameRecord[]) => backupWith(rated(), ...games);

async function storedProfile() {
  const games = await openGameRepository({ factory });
  const profile = await games.getProfile();
  games.close();
  return profile;
}

async function store(...records: GameRecord[]) {
  const games = await openGameRepository({ factory });
  for (const record of records) await games.saveGame(record);
  games.close();
}

/** As many finished games as are kept, ended at 1 to 1,000. */
const fill = () => store(...Array.from({ length: 1000 }, (_, i) => game(String(i + 1), i + 1)));

async function storedIds() {
  const games = await openGameRepository({ factory });
  const ids = (await games.listGames()).map((record) => record.id);
  games.close();
  return ids;
}

function open(path: string) {
  const user = userEvent.setup();
  const createBot = () => ({
    id: "fake@1",
    chooseMove: () => new Promise<{ move: string; thinkMs: number }>(() => {}),
    quit: () => {},
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <App createBot={createBot} factory={factory} />
    </MemoryRouter>,
  );
  const press = async (name: string) => user.click(await screen.findByRole("button", { name }));
  const choose = async (file: File) =>
    user.upload(await screen.findByLabelText("Restore a backup"), file);
  return { user, press, choose };
}

const dialog = () => screen.findByRole("dialog");
const inDialog = async (name: string) => within(await dialog()).getByRole("button", { name });

test("FLOW-11, A11Y-12: Home links to Settings", async () => {
  const { user } = open("/");

  await user.click(await screen.findByRole("link", { name: "Settings" }));

  expect(await screen.findByRole("heading", { level: 2, name: "Settings" })).toBeInTheDocument();
  expect(document.title).toBe("Settings · Spar");
});

test("STORE-05: Save a backup downloads every finished game", async () => {
  // A game in progress is left out.
  await store(game("a", 1), game("b", 2), unfinished("now"));
  const { press } = open("/settings");

  await press("Save a backup");

  await vi.waitFor(() => expect(downloads).toHaveLength(1));
  expect(downloads[0]!.name).toMatch(/^spar-backup-\d{4}-\d\d-\d\d\.json$/);
  const { games, profile } = JSON.parse(await textOf(downloads[0]!.file));
  expect(games.map((record: GameRecord) => record.id)).toEqual(["b", "a"]);
  expect(profile).toEqual(rated());
});

test("STORE-07: the games can be downloaded for other chess apps", async () => {
  await store(game("a", 1));
  const { press } = open("/settings");

  await press("Download for other chess apps");

  await vi.waitFor(() => expect(downloads).toHaveLength(1));
  expect(downloads[0]!.name).toMatch(/^spar-games-\d{4}-\d\d-\d\d\.pgn$/);
  expect(await textOf(downloads[0]!.file)).toContain('[Event "Spar"]');
});

test("STORE-05: with no finished games there's nothing to export", async () => {
  const { press } = open("/settings");

  await press("Save a backup");

  expect(await screen.findByText("There are no finished games yet.")).toBeInTheDocument();
  expect(downloads).toHaveLength(0);
});

test("STORE-06: importing says how many were imported and skipped, and your rating", async () => {
  await store(game("a", 1));
  const { choose } = open("/settings");

  const settled = rated({ rating: 1449.6, rd: 90, lastPlayedAt: Date.now() });
  await choose(backupWith(settled, game("a", 1), game("b", 2), game("c", 3)));

  expect(
    await screen.findByText("Restored 2 games. Skipped 1 already stored. Your rating is now 1450."),
  ).toBeInTheDocument();
  expect(await storedIds()).toEqual(["c", "b", "a"]);
});

test("STORE-17: restoring an older backup replaces your rating and difficulty", async () => {
  await seedProfile(factory, { rating: 1800, rd: 60, mode: "warmup", lastPlayedAt: Date.now() });
  const { choose, user } = open("/settings");

  await choose(backupWith(rated({ mode: "challenge", lastPlayedAt: 1 }), game("a", 1)));

  expect(
    await screen.findByText("Restored 1 game. Your rating is now 1200 · still finding your level."),
  ).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: /^Challenge/ })).toBeChecked();
  expect(await storedProfile()).toMatchObject({ rating: 1200, mode: "challenge" });
  await user.click(screen.getByRole("link", { name: "Spar" }));
  expect(await screen.findByText("Rating: 1200 · still finding your level")).toBeInTheDocument();
  expect(screen.getByText("Difficulty: Challenge")).toBeInTheDocument();
});

test("STORE-16: a file that isn't a backup imports nothing", async () => {
  const { choose } = open("/settings");

  await choose(new File(["1. e4 e5"], "game.json"));

  expect(await screen.findByText("That file isn't a Spar backup.")).toBeInTheDocument();
  expect(await storedIds()).toEqual([]);
});

test("STORE-16: a file over the size limit is refused without being read", async () => {
  const { choose } = open("/settings");
  const big = new File(["{}"], "big.json");
  Object.defineProperty(big, "size", { value: 60 * 1024 * 1024 });
  const read = vi.spyOn(big, "text");

  await choose(big);

  expect(await screen.findByText("That file is too big to be a Spar backup.")).toBeInTheDocument();
  expect(read).not.toHaveBeenCalled();
  expect(await storedIds()).toEqual([]);
});

test("STORE-13, STORE-14: an import past 1,000 asks first, and can be cancelled", async () => {
  await fill();
  const { choose, user } = open("/settings");

  await choose(backupWith(rated({ rating: 1500 }), game("new", 2000)));

  expect(await dialog()).toHaveAccessibleName(
    "Spar keeps 1,000 games. Restoring these will leave out the oldest 1. Save a backup first to keep them.",
  );
  await user.click(await inDialog("Cancel"));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(await storedIds()).not.toContain("new");
  expect(await storedProfile()).toEqual(rated());
});

test("STORE-13, STORE-14: exporting leaves the choice open, then Continue imports", async () => {
  await fill();
  const { choose, user } = open("/settings");
  await choose(backup(game("new", 2000)));

  await user.click(await inDialog("Save a backup"));
  await vi.waitFor(() => expect(downloads).toHaveLength(1));
  await user.click(await inDialog("Continue"));

  expect(await screen.findByText(/1 older game wasn't kept\./)).toBeInTheDocument();
  const ids = await storedIds();
  expect(ids).toContain("new");
  expect(ids).not.toContain("1");
});

const WARNING =
  "Spar keeps 1,000 games. Finishing this one will remove your oldest. Save a backup first to keep it.";

test("STORE-13: with 1,000 games stored, New game warns first", async () => {
  await fill();
  const { press, user } = open("/");

  await press("New game");
  expect(await dialog()).toHaveAccessibleName(WARNING);
  await user.click(await inDialog("Save a backup"));
  await vi.waitFor(() => expect(downloads).toHaveLength(1));
  expect(JSON.parse(await textOf(downloads[0]!.file)).profile).toEqual(rated());

  await user.click(await inDialog("Cancel"));
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();

  await press("New game");
  await user.click(await inDialog("Continue"));
  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(await storedIds()).toHaveLength(1000);
});

test("STORE-13, A11Y-03: Escape cancels the warning at once, before the browser closes it", async () => {
  await fill();
  const { press } = open("/");
  await press("New game");

  // What a browser sends on Escape. The dialog's close event only comes later.
  fireEvent(await dialog(), new Event("cancel", { cancelable: true }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New game" })).toHaveFocus();
});

test("STORE-13, A11Y-03: Escape cancels a restore and returns to its control", async () => {
  await fill();
  const { choose } = open("/settings");
  await choose(backup(game("new", 2000)));

  fireEvent(await dialog(), new Event("cancel", { cancelable: true }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Restore a backup")).toHaveFocus();
});

test("STORE-13: New game at the end of the 1,000th game warns too", async () => {
  await store(...Array.from({ length: 999 }, (_, i) => game(String(i + 1), i + 1)));
  const { press, user } = open("/");
  await press("New game");
  await screen.findByRole("grid");
  await press("Resign");
  await user.click(await inDialog("Resign"));

  await press("New game");

  expect(await dialog()).toHaveAccessibleName(WARNING);
  await user.click(await inDialog("Continue"));
  expect(await screen.findByRole("button", { name: "Resign" })).toBeInTheDocument();
});

test("STORE-13, STORE-14: an unfinished game counts when an import is warned about", async () => {
  await store(...Array.from({ length: 999 }, (_, i) => game(String(i + 1), i + 1)));
  await store(unfinished("now"));
  const { choose } = open("/settings");

  await choose(backup(game("new", 2000)));

  expect(await dialog()).toHaveAccessibleName(
    "Spar keeps 1,000 games. Restoring these will leave out the oldest 1. Save a backup first to keep them.",
  );
});
