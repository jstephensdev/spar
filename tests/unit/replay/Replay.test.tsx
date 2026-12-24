import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../../../src/app/App";
import { newClock } from "../../../src/game/clock";
import type { Game } from "../../../src/game/newGame";
import { playMove, resign, timeOut, type Turn } from "../../../src/game/playMove";
import { toRecord } from "../../../src/storage/gameRecord";
import { openGameRepository } from "../../../src/storage/gameRepository";
import { seedProfile } from "../seedProfile";
import { SETUP } from "../rated";

// A new, empty browser database for each test.
let factory: IDBFactory;
beforeEach(async () => {
  factory = new IDBFactory();
  await seedProfile(factory);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Opens Spar at this address. Replay needs no bot, so making one is recorded. */
function open(path: string) {
  const user = userEvent.setup();
  const createBot = vi.fn(() => ({
    id: "fake@1",
    chooseMove: () => new Promise<{ move: string; thinkMs: number }>(() => {}),
    quit: () => {},
  }));
  render(
    <MemoryRouter initialEntries={[path]}>
      <App createBot={createBot} factory={factory} />
    </MemoryRouter>,
  );
  const press = async (name: string) => user.click(await screen.findByRole("button", { name }));
  return { user, press, createBot };
}

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const announced = (text: string) =>
  vi.waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(text));

function turnAfter(playerColor: Game["playerColor"], ...moves: string[]) {
  let turn: Turn = { game: { playerColor, moves: [] }, clock: newClock() };
  for (const move of moves) {
    turn = playMove(turn, { from: move.slice(0, 2), to: move.slice(2) }, 0);
  }
  return turn;
}

// 1. f3 e5 2. g4 Qh4#
const FOOLS_MATE = ["f2f3", "e7e5", "g2g4", "d8h4"];
const day = (date: number) => Date.UTC(2026, 11, date, 12);
const shortDate = (date: number) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(day(date));

async function store(turn: Turn, id: string, endedAt = day(1)) {
  const games = await openGameRepository({ factory });
  await games.saveGame(toRecord(turn, { id, startedAt: 0, savedAt: endedAt, ...SETUP }, 0));
  games.close();
}

/** The games in the list, as links. */
const rows = async () =>
  within(await screen.findByRole("list", { name: "Past games" })).getAllByRole("link");

test("FLOW-02, REPLAY-01: Past games lists finished games, newest first", async () => {
  await store(turnAfter("w", ...FOOLS_MATE), "mate", day(1));
  await store(resign(turnAfter("w", "e2e4"), 0), "resigned", day(2));
  await store(timeOut(turnAfter("w", "e2e4", "e7e5"), 900_000), "timeout", day(3));
  await store(turnAfter("b", ...FOOLS_MATE), "won", day(4));
  await store(turnAfter("w", "e2e4", "e7e5"), "unfinished");
  const { user } = open("/");

  await user.click(await screen.findByRole("link", { name: "Past games" }));

  const games = await rows();
  expect(games).toHaveLength(4);
  for (const [index, parts] of [
    ["Won by checkmate", shortDate(4), "as Black", "2 moves"],
    ["Lost on time", shortDate(3), "as White", "1 move"],
    ["Lost by resignation", shortDate(2), "as White", "1 move"],
    ["Lost by checkmate", shortDate(1), "as White", "2 moves"],
  ].entries()) {
    for (const part of parts) expect(games[index]).toHaveTextContent(part);
  }
});

test("REPLAY-01: each past game shows its difficulty and both ratings, which Replay doesn't", async () => {
  const games = await openGameRepository({ factory });
  const setup = { ...SETUP, mode: "spar" as const, playerRatingBefore: 1199.6, botRating: 1275 };
  const turn = resign(turnAfter("w", "e2e4"), 0);
  await games.saveGame(toRecord(turn, { id: "a", startedAt: 0, savedAt: day(1), ...setup }, 0));
  games.close();
  const { user } = open("/games");

  const [game] = await rows();
  expect(game).toHaveTextContent("Spar · You 1200, bot 1275");

  await user.click(game!);
  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(screen.queryByText(/bot 1275/)).not.toBeInTheDocument();
});

test("REPLAY-14: each row leads with who won, under a heading for its month", async () => {
  await store(resign(turnAfter("w", "e2e4"), 0), "lost", Date.UTC(2026, 10, 15, 12));
  await store(turnAfter("b", ...FOOLS_MATE), "won", day(4));
  await store(turnAfter("w", ...FOOLS_MATE), "lost-too", day(5));
  open("/games");

  const games = await rows();
  expect(games.map((game) => game.textContent?.match(/^\W*(Won|Lost|Draw)/)?.[1])).toEqual([
    "Lost",
    "Won",
    "Lost",
  ]);
  const month = (date: number) =>
    new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(date);
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
    month(day(5)),
    month(Date.UTC(2026, 10, 15, 12)),
  ]);
  const december = screen.getByRole("list", { name: month(day(5)) });
  expect(within(december).getAllByRole("link")).toHaveLength(2);
});

/** Games "g1" (the oldest) to "g<count>", each ended a minute after the one before. */
async function storeMany(count: number) {
  for (let number = 1; number <= count; number++) {
    await store(resign(turnAfter("w", "e2e4"), 0), `g${number}`, day(1) + number * 60_000);
  }
}
const addresses = async () => (await rows()).map((row) => row.getAttribute("href"));
const newestFirst = (from: number, to: number) =>
  Array.from({ length: from - to + 1 }, (_, index) => `/games/g${from - index}`);
const pages = () => screen.getByRole("navigation", { name: "Pages" });
const pageLink = (name: string) => within(pages()).getByRole("link", { name });

test("REPLAY-15: 20 games fit on one page, with no page links", async () => {
  await storeMany(20);
  open("/games");

  expect(await rows()).toHaveLength(20);
  expect(screen.queryByRole("navigation", { name: "Pages" })).not.toBeInTheDocument();
});

test("REPLAY-15: more are split into pages, and focus moves to the heading", async () => {
  await storeMany(45);
  const { user } = open("/games");

  expect(await addresses()).toEqual(newestFirst(45, 26));
  expect(screen.getByText("Page 1 of 3 · 45 games")).toBeInTheDocument();
  expect(within(pages()).queryByRole("link", { name: "Previous" })).not.toBeInTheDocument();

  await user.click(pageLink("Next"));
  expect(await addresses()).toEqual(newestFirst(25, 6));
  expect(screen.getByRole("heading", { name: "Past games" })).toHaveFocus();
  expect(pageLink("Page 2")).toHaveAttribute("aria-current", "page");

  await user.click(pageLink("Last"));
  expect(await addresses()).toEqual(newestFirst(5, 1));
  expect(within(pages()).queryByRole("link", { name: "Next" })).not.toBeInTheDocument();

  await user.click(pageLink("Previous"));
  expect(await addresses()).toEqual(newestFirst(25, 6));
  await user.click(pageLink("First"));
  expect(await addresses()).toEqual(newestFirst(45, 26));
});

test.each([
  ["99", 2],
  ["0", 1],
  ["-3", 1],
  ["two", 1],
])("REPLAY-15: ?page=%s shows page %i", async (asked, shown) => {
  await storeMany(21);
  open(`/games?page=${asked}`);

  expect(await screen.findByText(`Page ${shown} of 2 · 21 games`)).toBeInTheDocument();
});

const choose = async (user: ReturnType<typeof userEvent.setup>, label: string, option: string) =>
  user.selectOptions(await screen.findByRole("combobox", { name: label }), option);

async function storeMixed() {
  const spar = { ...SETUP, mode: "spar" as const };
  await store(turnAfter("w", ...FOOLS_MATE), "lost-white", day(1));
  await store(turnAfter("b", ...FOOLS_MATE), "won-black", day(2));
  const games = await openGameRepository({ factory });
  const turn = resign(turnAfter("w", "e2e4"), 0);
  await games.saveGame(toRecord(turn, { id: "spar", startedAt: 0, savedAt: day(3), ...spar }, 0));
  games.close();
}

test("REPLAY-16: the filters narrow the list, together, and can be cleared", async () => {
  await storeMixed();
  const { user, press } = open("/games");

  await choose(user, "Result", "Lost");
  expect(await addresses()).toEqual(["/games/spar", "/games/lost-white"]);
  expect(screen.getByText("2 games")).toBeInTheDocument();

  await choose(user, "Difficulty", "Spar");
  expect(await addresses()).toEqual(["/games/spar"]);
  expect(screen.getByText("1 game")).toBeInTheDocument();

  await choose(user, "Color", "Black");
  expect(screen.getByText("No games match these filters.")).toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Past games" })).not.toBeInTheDocument();

  await press("Clear filters");
  expect(await rows()).toHaveLength(3);
  expect(screen.getByRole("combobox", { name: "Result" })).toHaveFocus();
  expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
});

test("REPLAY-16: the address holds the filters, and unknown ones are ignored", async () => {
  await storeMixed();
  open("/games?result=won&color=purple");

  expect(await addresses()).toEqual(["/games/won-black"]);
  expect(screen.getByRole("combobox", { name: "Result" })).toHaveDisplayValue("Won");
  expect(screen.getByRole("combobox", { name: "Color" })).toHaveDisplayValue("All");
});

test("REPLAY-16: changing a filter goes back to page 1, and page links keep it", async () => {
  await storeMany(45);
  const { user } = open("/games?page=3");

  await choose(user, "Result", "Lost");
  expect(await screen.findByText("Page 1 of 3 · 45 games")).toBeInTheDocument();

  await user.click(pageLink("Next"));
  expect(screen.getByRole("combobox", { name: "Result" })).toHaveDisplayValue("Lost");
  expect(screen.getByText("Page 2 of 3 · 45 games")).toBeInTheDocument();
});

test("REPLAY-02: with no finished games, Past games offers a new one", async () => {
  const { press } = open("/games");
  expect(await screen.findByText("No finished games yet.")).toBeInTheDocument();

  await press("New game");

  expect(await screen.findByRole("grid")).toBeInTheDocument();
});

test("STORE-11: Past games says if the games can't be loaded", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(factory, "open").mockImplementation(() => {
    throw new DOMException("No", "UnknownError");
  });

  const { press, user } = open("/games");
  // Without the stored rating, a level has to be picked again.
  await press("Not sure");
  await user.click(await screen.findByRole("link", { name: "Past games" }));

  expect(await screen.findByRole("heading", { name: "Past games" })).toBeInTheDocument();
  expect(await screen.findByText("Your saved games couldn't be loaded.")).toBeInTheDocument();
});

/** Opens the replay of the checkmated game, as White. */
async function openReplay(turn = turnAfter("w", ...FOOLS_MATE)) {
  await store(turn, "mate");
  const view = open("/games/mate");
  await screen.findByRole("grid");
  return view;
}

test("REPLAY-03: a game opens at the start, with the full move list", async () => {
  await store(turnAfter("w", ...FOOLS_MATE), "mate");
  const { user } = open("/games");

  await user.click((await rows())[0]!);

  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(square("f2")).toHaveAccessibleName("f2, white pawn");
  const moves = screen.getByRole("list", { name: "Moves" });
  expect(moves).toHaveTextContent("1. f3 e5");
  expect(moves).toHaveTextContent("2. g4 Qh4#");
});

test("REPLAY-04: buttons step through the game, and jump to either end", async () => {
  const { press } = await openReplay();
  const button = (name: string) => screen.getByRole("button", { name });
  expect(button("Previous move")).toHaveAttribute("aria-disabled", "true");
  expect(button("Start")).toHaveAttribute("aria-disabled", "true");

  await press("Next move");
  expect(square("f3")).toHaveAccessibleName("f3, white pawn");
  await press("Previous move");
  expect(square("f3")).toHaveAccessibleName("f3, empty");

  await press("End");
  expect(square("h4")).toHaveAccessibleName("h4, black queen");
  expect(button("Next move")).toHaveAttribute("aria-disabled", "true");
  expect(button("End")).toHaveAttribute("aria-disabled", "true");

  await press("Start");
  expect(square("h4")).toHaveAccessibleName("h4, empty");
});

test("REPLAY-04: the arrow, Home and End keys do the same", async () => {
  const { user } = await openReplay();

  await user.keyboard("{ArrowRight}{ArrowRight}");
  expect(square("e5")).toHaveAccessibleName("e5, black pawn");
  await user.keyboard("{ArrowLeft}");
  expect(square("e5")).toHaveAccessibleName("e5, empty");
  await user.keyboard("{End}");
  expect(square("h4")).toHaveAccessibleName("h4, black queen");
  await user.keyboard("{Home}");
  expect(square("f3")).toHaveAccessibleName("f3, empty");
});

test("REPLAY-04, A11Y-02: on the board, the arrow keys still move between squares", async () => {
  const { user } = await openReplay();
  square("a1").focus();

  await user.keyboard("{ArrowRight}");

  expect(square("b1")).toHaveFocus();
  expect(square("f3")).toHaveAccessibleName("f3, empty");
});

test("REPLAY-04: with a modifier held, the keys are left to the browser", async () => {
  const { user } = await openReplay();

  await user.keyboard("{Alt>}{ArrowRight}{/Alt}");

  expect(square("f3")).toHaveAccessibleName("f3, empty");
});

test("REPLAY-08: the board is shown from your side, and takes no moves", async () => {
  const { user, createBot } = await openReplay(turnAfter("b", ...FOOLS_MATE));

  expect(screen.getAllByRole("gridcell")[0]).toHaveAccessibleName("h1, white rook");
  expect(screen.getByRole("grid")).toHaveAttribute("aria-readonly", "true");
  await user.click(square("e2"));
  expect(square("e2")).not.toHaveAttribute("aria-selected");
  expect(createBot).not.toHaveBeenCalled();
});

test("REPLAY-09: the result and how the game ended are shown", async () => {
  await openReplay(resign(turnAfter("w", "e2e4"), 0));

  expect(screen.getByText("You resigned. Bot wins.")).toBeInTheDocument();
});

test("REPLAY-11: each step is announced", async () => {
  const { press } = await openReplay();

  await press("Next move");
  await announced("You played pawn to f3.");
  await press("End");
  await announced("Bot played queen to h4, checkmate. Bot wins.");
  await press("Start");
  await announced("Start of the game.");
});

test("REPLAY-13: a game that isn't stored says so", async () => {
  await store(turnAfter("w", "e2e4", "e7e5"), "unfinished");

  open("/games/unfinished");

  expect(await screen.findByText("That game isn't here.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Past games" })).toBeInTheDocument();
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();
});

test("FLOW-15, A11Y-12: each new screen has a title linking Home, title and heading", async () => {
  await store(turnAfter("w", ...FOOLS_MATE), "mate");
  const { user } = open("/games");
  expect(await screen.findByRole("heading", { level: 2, name: "Past games" })).toBeInTheDocument();
  expect(document.title).toBe("Past games · Spar");

  await user.click((await rows())[0]!);
  expect(await screen.findByRole("heading", { level: 2, name: "Replay" })).toBeInTheDocument();
  expect(document.title).toBe("Replay · Spar");

  await user.click(screen.getByRole("link", { name: "Spar" }));
  expect(await screen.findByRole("button", { name: "New game" })).toBeInTheDocument();
});

test("REPLAY-04, BOARD-09: a king in check is highlighted", async () => {
  const { press } = await openReplay();

  await press("End");

  expect(square("e1")).toHaveAttribute("data-check");
});

test("FLOW-10: New game on Past games asks first if a game is in progress", async () => {
  await store(turnAfter("w", "e2e4", "e7e5"), "unfinished");
  const { press } = open("/games");
  await screen.findByText("No finished games yet.");

  await press("New game");

  expect(screen.getByRole("dialog", { name: "You have a game in progress." })).toBeInTheDocument();
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();
});

const moveButton = (name: string) =>
  within(screen.getByRole("list", { name: "Moves" })).getByRole("button", { name });
const highlighted = () =>
  [...document.querySelectorAll<HTMLElement>("[data-last-move]")]
    .map((cell) => cell.dataset.square)
    .sort();

test("REPLAY-05: selecting a move in the list jumps to the position after it", async () => {
  const { user } = await openReplay();

  await user.click(moveButton("2. g4"));

  expect(square("g4")).toHaveAccessibleName("g4, white pawn");
  expect(square("h4")).toHaveAccessibleName("h4, empty");
  await announced("You played pawn to g4.");
});

test("REPLAY-07: the move shown is highlighted on the board and in the list", async () => {
  const { press, user } = await openReplay();
  expect(highlighted()).toEqual([]);

  await press("Next move");
  expect(highlighted()).toEqual(["f2", "f3"]);
  expect(moveButton("1. f3")).toHaveAttribute("aria-current", "step");

  await user.click(moveButton("1… e5"));
  expect(highlighted()).toEqual(["e5", "e7"]);
  expect(moveButton("1… e5")).toHaveAttribute("aria-current", "step");
  expect(moveButton("1. f3")).not.toHaveAttribute("aria-current");
});

test("REPLAY-07: a collapsed list shows the move on the board", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const { press } = await openReplay();
  const summary = () => document.querySelector(".move-list summary");
  expect(summary()).toHaveTextContent("Start of the game");

  await press("Next move");

  expect(summary()).toHaveTextContent("1. f3");
});

/** 1. e4 e5 2. Nf3 Nc6, taking a minute over Nf3. */
function timedGame() {
  let turn: Turn = { game: { playerColor: "w", moves: [] }, clock: newClock() };
  for (const [move, at] of [
    ["e2e4", 0],
    ["e7e5", 0],
    ["g1f3", 60_000],
    ["b8c6", 60_000],
  ] as const) {
    turn = playMove(turn, { from: move.slice(0, 2), to: move.slice(2) }, at);
  }
  return resign(turn, 60_000);
}

test("REPLAY-06: your clock shows the time recorded at each position", async () => {
  const { press } = await openReplay(timedGame());
  const clock = () => screen.getByRole("timer");

  for (const time of ["15:00", "15:00", "15:00", "14:00", "14:00"]) {
    expect(clock()).toHaveTextContent(time);
    await press("Next move");
  }
});

test("REPLAY-06: a game lost on time ends at 0:00, without a spoken warning", async () => {
  const { press } = await openReplay(timeOut(turnAfter("w", "e2e4", "e7e5"), 900_000));

  await press("End");

  expect(screen.getByRole("timer")).toHaveTextContent("0:00");
  // Only the step is read out.
  expect(screen.queryByTestId("clock-warning")).not.toBeInTheDocument();
});

test("REPLAY-10: the message at the end of a game has a Replay button", async () => {
  const { press, user } = open("/");
  await press("New game");
  await screen.findByRole("grid");
  await press("Resign");
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Resign" }));

  await press("Replay");

  expect(await screen.findByRole("heading", { name: "Replay" })).toBeInTheDocument();
  expect(await screen.findByText("You resigned. Bot wins.")).toBeInTheDocument();
});

/** Opens a replay, then fakes the timers, so that seconds can pass at once. */
async function openAutoplay() {
  await openReplay();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  // userEvent hangs on faked timers, so these are plain clicks.
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  return { click, wait };
}

test("REPLAY-12: Play steps through the game, a move a second, and stops", async () => {
  const { click, wait } = await openAutoplay();

  click("Play");
  await wait(999);
  expect(square("f3")).toHaveAccessibleName("f3, empty");
  await wait(1);
  expect(square("f3")).toHaveAccessibleName("f3, white pawn");

  // A second at a time: the screen is only redrawn after each wait.
  for (let second = 2; second <= 4; second++) await wait(1_000);
  expect(square("h4")).toHaveAccessibleName("h4, black queen");
  expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
});

test("REPLAY-12: Pause stops it, and so does stepping by hand", async () => {
  const { click, wait } = await openAutoplay();

  click("Play");
  await wait(1_000);
  click("Pause");
  await wait(5_000);
  expect(square("e5")).toHaveAccessibleName("e5, empty");

  click("Play");
  click("Next move");
  await wait(5_000);
  expect(square("e5")).toHaveAccessibleName("e5, black pawn");
  expect(square("g4")).toHaveAccessibleName("g4, empty");
  expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
});

test("REPLAY-12: at the end, Play starts again from the beginning", async () => {
  const { click, wait } = await openAutoplay();
  click("End");

  click("Play");

  expect(square("f3")).toHaveAccessibleName("f3, empty");
  await wait(1_000);
  expect(square("f3")).toHaveAccessibleName("f3, white pawn");
});
