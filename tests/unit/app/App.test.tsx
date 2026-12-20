import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "../../../src/app/App";
import type { BotPolicy } from "../../../src/engine/botPolicy";
import { newClock } from "../../../src/game/clock";
import type { Game } from "../../../src/game/newGame";
import { playMove, resign, type Turn } from "../../../src/game/playMove";
import { toRecord } from "../../../src/storage/gameRecord";
import {
  MIGRATIONS,
  openGameRepository,
  type Migration,
} from "../../../src/storage/gameRepository";
import { seedProfile } from "../seedProfile";
import { SETUP } from "../rated";

// A new, empty browser database for each test.
let factory: IDBFactory;
// What performance.now() says, so that tests can let time pass on the clock.
let now: number;
beforeEach(async () => {
  factory = new IDBFactory();
  await seedProfile(factory);
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  // The first game is as White.
  vi.spyOn(Math, "random").mockReturnValue(0);
});
afterEach(() => {
  vi.restoreAllMocks();
});

// A bot that answers with these moves, then never answers again.
function fakeBot(...moves: string[]) {
  const bot: BotPolicy = {
    id: "fake@1",
    chooseMove: vi.fn(() => {
      const move = moves.shift();
      return move
        ? Promise.resolve({ move, thinkMs: 0 })
        : new Promise<{ move: string; thinkMs: number }>(() => {});
    }),
    quit: vi.fn(),
  };
  return bot;
}

/** Opens Spar at this address. */
function open(path = "/", bot = fakeBot(), migrations?: readonly Migration[]) {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <App createBot={() => bot} factory={factory} migrations={migrations} />
    </MemoryRouter>,
  );
  const press = async (name: string) => user.click(await screen.findByRole("button", { name }));
  const move = async (from: string, to: string) => {
    await user.click(square(from));
    await user.click(square(to));
  };
  return { user, bot, press, move };
}

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const announced = (text: string) =>
  vi.waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(text), { timeout: 2000 });

/** What's stored: the unfinished game, and the finished ones newest first. */
async function stored() {
  const games = await openGameRepository({ factory });
  const result = { current: await games.getInProgressGame(), finished: await games.listGames() };
  games.close();
  return result;
}

async function store(turn: Turn, id = "old") {
  const games = await openGameRepository({ factory });
  // Saved the moment the last move was made.
  await games.saveGame(
    toRecord(turn, { id, startedAt: 0, savedAt: 1, ...SETUP }, turn.clock.since ?? 0),
  );
  games.close();
}

function turnAfter(playerColor: Game["playerColor"], ...moves: [move: string, at: number][]) {
  let turn: Turn = { game: { playerColor, moves: [] }, clock: newClock() };
  for (const [move, at] of moves) {
    turn = playMove(turn, { from: move.slice(0, 2), to: move.slice(2) }, at);
  }
  return turn;
}

// 1. e4 e5, having taken no time, so it's your move.
const yourMove = () => turnAfter("w", ["e2e4", 0], ["e7e5", 0]);

test("FLOW-02, FLOW-03: Home has New game, which starts a game", async () => {
  const { press } = open();
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();

  await press("New game");

  expect(await screen.findByRole("grid")).toBeInTheDocument();
  await announced("New game. You play White.");
});

test("STORE-01: a game is saved after every move, from your first", async () => {
  const { press, move } = open("/", fakeBot("e7e5"));
  await press("New game");
  await screen.findByRole("grid");
  expect((await stored()).current).toBeUndefined();

  await move("e2", "e4");
  await announced("Bot played pawn to e5.");

  await vi.waitFor(async () => expect((await stored()).current?.pgn).toContain("e5"));
});

test("STORE-01: as Black, the bot's first move alone isn't saved", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.9);
  const { press } = open("/", fakeBot("e2e4"));
  await press("New game");
  await announced("Bot played pawn to e4.");

  expect((await stored()).current).toBeUndefined();
});

test("STORE-02: a finished game is saved, and the next one on its own", async () => {
  const { press, move } = open("/", fakeBot("e7e5", "d8h4", "e2e4"));
  await press("New game");
  await screen.findByRole("grid");
  await move("f2", "f3");
  await announced("Bot played pawn to e5.");
  await move("g2", "g4");
  await announced("Bot wins.");
  await vi.waitFor(async () => expect((await stored()).finished).toHaveLength(1));
  expect((await stored()).current).toBeUndefined();

  // As Black this time.
  await press("New game");
  await announced("Bot played pawn to e4.");
  await move("e7", "e5");

  await vi.waitFor(async () => expect((await stored()).current?.playerColor).toBe("b"));
  expect((await stored()).finished).toHaveLength(1);
});

test("STORE-02, RULES-08: resigning saves a loss, even before your first move", async () => {
  const { press, user } = open();
  await press("New game");
  await screen.findByRole("grid");

  await press("Resign");
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Resign" }));

  await vi.waitFor(async () =>
    expect((await stored()).finished[0]?.pgn).toContain('[Result "0-1"]'),
  );
});

test("FLOW-15, CLOCK-10: the Home link saves your time and stops the bot", async () => {
  const { press, move, user, bot } = open("/", fakeBot("e7e5"));
  await press("New game");
  await screen.findByRole("grid");
  await move("e2", "e4");
  await announced("Bot played pawn to e5.");

  now = 60_000;
  await user.click(screen.getByRole("link", { name: "Spar" }));

  expect(await screen.findByRole("button", { name: "Resume" })).toBeInTheDocument();
  await vi.waitFor(async () => expect((await stored()).current?.clockLeftMs).toBe(14 * 60_000));
  expect(bot.quit).toHaveBeenCalled();
});

test("FLOW-09: at launch, an unfinished game can be resumed or resigned", async () => {
  await store(yourMove());

  open();

  expect(await screen.findByRole("button", { name: "Resume" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Resign" })).toBeInTheDocument();
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();
});

test("FLOW-09, CLOCK-10, RULES-14: resuming brings back the board and clock", async () => {
  await store(turnAfter("w", ["e2e4", 0], ["e7e5", 0], ["g1f3", 60_000], ["b8c6", 60_000]));
  const { press } = open();

  await press("Resume");

  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(square("f3")).toHaveAccessibleName("f3, white knight");
  expect(screen.getByRole("timer")).toHaveTextContent("14:00");
  await announced("Game resumed. You play White.");

  // Your turn, so the clock is running.
  now = 30_000;
  await vi.waitFor(() => expect(screen.getByRole("timer")).toHaveTextContent("13:30"));
});

test("FLOW-09: a game resumed on the bot's turn carries on with its move", async () => {
  await store(turnAfter("w", ["e2e4", 0]));
  const { press } = open("/", fakeBot("e7e5"));

  await press("Resume");

  await announced("Bot played pawn to e5.");
});

test("FLOW-09, A11Y-03: resigning from Home asks first", async () => {
  await store(yourMove());
  const { press, user } = open();
  const dialog = () => screen.getByRole("dialog", { name: "Resign this game?" });

  await press("Resign");
  await user.click(within(dialog()).getByRole("button", { name: "Keep playing" }));
  expect((await stored()).current?.id).toBe("old");

  await press("Resign");
  await user.click(within(dialog()).getByRole("button", { name: "Resign" }));

  await vi.waitFor(async () => expect((await stored()).finished[0]?.id).toBe("old"));
  expect(screen.queryByRole("button", { name: "Resume" })).not.toBeInTheDocument();
});

test("FLOW-10: New game with a game in progress can be cancelled", async () => {
  await store(yourMove());
  const { press, user } = open();
  await screen.findByRole("button", { name: "Resume" });

  await press("New game");
  const dialog = screen.getByRole("dialog", { name: "You have a game in progress." });
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  expect((await stored()).current?.id).toBe("old");
});

test("FLOW-10: New game can resume the game instead", async () => {
  await store(yourMove());
  const { press, user } = open();
  await screen.findByRole("button", { name: "Resume" });

  await press("New game");
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Resume" }));

  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(square("e4")).toHaveAccessibleName("e4, white pawn");
});

test("FLOW-10, RULES-01: resigning there starts a new game, as the other color", async () => {
  await store(yourMove());
  const { press, user } = open();
  await screen.findByRole("button", { name: "Resume" });

  await press("New game");
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Resign" }));

  await announced("New game. You play Black.");
  expect((await stored()).finished[0]?.id).toBe("old");
});

test("RULES-01: the next color is the opposite of your newest saved game's", async () => {
  // Math.random would give White.
  await store(resign(yourMove(), 0));
  const { press } = open();

  await press("New game");

  await announced("New game. You play Black.");
});

test("FLOW-09: reloading on Play goes to Home with the game to resume", async () => {
  await store(yourMove());

  open("/play");

  expect(await screen.findByRole("button", { name: "Resume" })).toBeInTheDocument();
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();
});

test("FLOW-09: with no game to play, Play goes to Home", async () => {
  open("/play");

  expect(await screen.findByRole("button", { name: "New game" })).toBeInTheDocument();
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();
});

test("A11Y-03: opening a game from Home puts focus on the board", async () => {
  const { press } = open();

  await press("New game");

  await vi.waitFor(() => expect(square("a1")).toHaveFocus());
});

test("A11Y-12: Home and Play each have their own title", async () => {
  const { press } = open();
  await vi.waitFor(() => expect(document.title).toBe("Spar"));

  await press("New game");

  await vi.waitFor(() => expect(document.title).toBe("Play · Spar"));
});

/** Makes every write fail, as the browser would for this reason. */
const failWrites = (name: string) =>
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("No", name);
  });

/** Starts a game and makes your first move, which is when it's first saved. */
async function startAndMove(bot = fakeBot("e7e5", "b8c6")) {
  const view = open("/", bot);
  await view.press("New game");
  await screen.findByRole("grid");
  await view.move("e2", "e4");
  await announced("Bot played pawn to e5.");
  return view;
}

const alerted = async (text: string) =>
  expect(await screen.findByText(text)).toHaveAttribute("role", "alert");

test("STORE-11: a failed save is told, and the game carries on", async () => {
  failWrites("UnknownError");

  const { move } = await startAndMove();

  await alerted("Your game couldn't be saved.");
  await move("g1", "f3");
  await announced("Bot played knight to c6.");
});

test("STORE-11: when storage is full, the message says the device is out of space", async () => {
  failWrites("QuotaExceededError");

  await startAndMove();

  await alerted("Not saved: your device is out of storage space.");
});

test("STORE-11: the message goes once a save succeeds", async () => {
  const failing = failWrites("UnknownError");
  const { move } = await startAndMove();
  await alerted("Your game couldn't be saved.");

  failing.mockRestore();
  await move("g1", "f3");

  await vi.waitFor(() =>
    expect(screen.queryByText("Your game couldn't be saved.")).not.toBeInTheDocument(),
  );
});

test("STORE-11: if saved games can't be loaded, Spar says so and you can still play", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(factory, "open").mockImplementation(() => {
    throw new DOMException("No", "UnknownError");
  });
  const { press } = open();

  await alerted("Your saved games couldn't be loaded.");
  // Without the stored rating, a level has to be picked again.
  await press("Not sure");
  await press("New game");

  expect(await screen.findByRole("grid")).toBeInTheDocument();
});

test("STORE-15: a save refused because of another tab is told", async () => {
  const { press, move } = open("/", fakeBot("e7e5"));
  await press("New game");
  await screen.findByRole("grid");
  // Another tab saves its own game first.
  await store(yourMove(), "elsewhere");

  await move("e2", "e4");

  await alerted("Not saved: another tab has changed your games.");
  expect((await stored()).current?.id).toBe("elsewhere");
});

test("STORE-10: an upgrade held up by another tab says what to do, until it's done", async () => {
  (await openGameRepository({ factory })).close();
  // A tab that doesn't let go of the database.
  const otherTab = await new Promise<IDBDatabase>((resolve) => {
    const request = factory.open("spar");
    request.onsuccess = () => resolve(request.result);
  });
  const message = "Close Spar in your other tabs, or reload, to finish updating.";

  // A later version that changes nothing, to have something to upgrade to.
  open("/", fakeBot(), [...MIGRATIONS, () => {}]);

  await alerted(message);
  otherTab.close();
  expect(await screen.findByRole("button", { name: "New game" })).toBeInTheDocument();
  expect(screen.queryByText(message)).not.toBeInTheDocument();
});

describe("persistent storage", () => {
  const persist = vi.fn(() => Promise.resolve(true));
  beforeEach(() => {
    persist.mockClear();
    Object.defineProperty(navigator, "storage", { value: { persist }, configurable: true });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "storage");
  });

  test("STORE-08: it's asked for when a game is first saved, and only then", async () => {
    const { press, move } = open("/", fakeBot("e7e5", "b8c6"));
    await press("New game");
    await screen.findByRole("grid");
    expect(persist).not.toHaveBeenCalled();

    await move("e2", "e4");
    await announced("Bot played pawn to e5.");
    await move("g1", "f3");
    await announced("Bot played knight to c6.");

    expect(persist).toHaveBeenCalledTimes(1);
  });
});

test("BOT-12: a game the bot fails in is deleted", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const bot = fakeBot("e7e5");
  const { press, move, user } = open("/", bot);
  await press("New game");
  await screen.findByRole("grid");
  await move("e2", "e4");
  await announced("Bot played pawn to e5.");
  await vi.waitFor(async () => expect((await stored()).current).toBeDefined());
  vi.mocked(bot.chooseMove).mockRejectedValue(new Error("Broken"));

  await move("g1", "f3");
  expect(await screen.findByText(/The bot stopped working/)).toBeInTheDocument();

  await vi.waitFor(async () => expect((await stored()).current).toBeUndefined());
  // Leaving doesn't bring it back.
  await user.click(screen.getByRole("link", { name: "Spar" }));
  expect(await screen.findByRole("button", { name: "New game" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Resume" })).not.toBeInTheDocument();
  expect((await stored()).current).toBeUndefined();
});

test("STORE-11: a resignation that can't be saved leaves the game to resume", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await store(yourMove());
  failWrites("UnknownError");
  const { press, user } = open();

  await press("Resign");
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Resign" }));

  await alerted("Your game couldn't be saved.");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
});
