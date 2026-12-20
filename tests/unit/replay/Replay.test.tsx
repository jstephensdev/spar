import { render, screen, within } from "@testing-library/react";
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

// A new, empty browser database for each test.
let factory: IDBFactory;
beforeEach(() => {
  factory = new IDBFactory();
});
afterEach(() => {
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
  await games.saveGame(toRecord(turn, { id, startedAt: 0, savedAt: endedAt }, 0));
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

  open("/games");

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

test("FLOW-15, A11Y-12: each new screen has a Home link, title and heading", async () => {
  await store(turnAfter("w", ...FOOLS_MATE), "mate");
  const { user } = open("/games");
  expect(await screen.findByRole("heading", { level: 2, name: "Past games" })).toBeInTheDocument();
  expect(document.title).toBe("Past games · Spar");

  await user.click((await rows())[0]!);
  expect(await screen.findByRole("heading", { level: 2, name: "Replay" })).toBeInTheDocument();
  expect(document.title).toBe("Replay · Spar");

  await user.click(screen.getByRole("link", { name: "Home" }));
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
