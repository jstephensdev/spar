import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Play } from "../../../src/app/Play";
import type { BotPolicy } from "../../../src/engine/botPolicy";
import type { Game } from "../../../src/game/newGame";
import { SETUP } from "../rated";

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const board = () => screen.getByRole("grid");
const announcement = () => screen.getByRole("status");

// A bot that answers with these moves, then never answers again.
function fakeBot(...moves: string[]) {
  const chooseMove = vi.fn(() => {
    const move = moves.shift();
    return move
      ? Promise.resolve({ move, thinkMs: 0 })
      : new Promise<{ move: string; thinkMs: number }>(() => {});
  });
  const bot: BotPolicy = { id: "fake@1", chooseMove, quit: vi.fn() };
  return bot;
}

// Starts a game against the bot, as White unless the game says otherwise.
function start(bot: BotPolicy, game: Partial<Game> = {}) {
  const user = userEvent.setup();
  const view = render(
    <Play
      newSetup={() => SETUP}
      createBot={() => bot}
      firstGame={{ playerColor: "w", moves: [], ...game }}
    />,
  );
  const click = async (...names: string[]) => {
    for (const name of names) await user.click(square(name));
  };
  return { user, click, ...view };
}

// The bot takes at least half a second.
const announced = (text: string) =>
  vi.waitFor(() => expect(announcement()).toHaveTextContent(text), { timeout: 2000 });

const squaresWith = (attribute: string) =>
  [...document.querySelectorAll<HTMLElement>(`[${attribute}]`)]
    .map((cell) => cell.dataset.square)
    .sort();

test("BOT-11: a robot picture labelled Bot sits above the board", () => {
  const { container } = start(fakeBot());
  const label = screen.getByText("Bot");

  // Hidden from screen readers, as the label already says it.
  expect(container.querySelector(".opponent svg.robot")).toHaveAttribute("aria-hidden", "true");
  // Two eyes, which the stylesheet blinks and stills for reduced motion.
  expect(container.querySelectorAll(".opponent svg.robot .eye")).toHaveLength(2);
  expect(label.compareDocumentPosition(board())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

test("FLOW-03, BOARD-02: as White your side is at the bottom and you move first", () => {
  const bot = fakeBot();
  start(bot);

  expect(screen.getAllByRole("gridcell")[0]).toHaveAccessibleName("a8, black rook");
  expect(board()).not.toHaveAttribute("aria-readonly");
  expect(bot.chooseMove).not.toHaveBeenCalled();
});

test("FLOW-03, BOARD-02: as Black the board is flipped and the bot moves first", async () => {
  start(fakeBot("e2e4"), { playerColor: "b" });

  expect(screen.getAllByRole("gridcell")[0]).toHaveAccessibleName("h1, white rook");
  await announced("Bot played pawn to e4.");
  expect(square("e4")).toHaveAccessibleName("e4, white pawn");
});

test("BOARD-04, A11Y-09: the bot replies to your move, and it's announced", async () => {
  const { click } = start(fakeBot("e7e5"));

  await click("e2", "e4");
  expect(announcement()).toHaveTextContent("You played pawn to e4.");

  await announced("Bot played pawn to e5.");
  expect(square("e5")).toHaveAccessibleName("e5, black pawn");
  expect(squaresWith("data-last-move")).toEqual(["e5", "e7"]);
  expect(board()).not.toHaveAttribute("aria-readonly");
});

test("BOARD-11: you can't move while the bot is thinking", async () => {
  const { click } = start(fakeBot());

  await click("e2", "e4", "d2");

  expect(board()).toHaveAttribute("aria-readonly", "true");
  expect(screen.queryAllByRole("gridcell", { selected: true })).toHaveLength(0);
});

test("BOARD-11, A11Y-10: after the bot checkmates you, the board is closed", async () => {
  const { click } = start(fakeBot("d8h4"), { moves: ["f3", "e5"] });

  await click("g2", "g4");
  await announced("Bot played queen to h4, checkmate. Bot wins.");

  expect(board()).toHaveAttribute("aria-readonly", "true");
  expect(squaresWith("data-check")).toEqual(["e1"]);
});

test("RULES-05: a position repeated a third time ends the game", async () => {
  const bot = fakeBot("f6g8");
  const { click } = start(bot, { moves: ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6"] });

  await click("f3", "g1");
  await announced("Draw by repetition.");

  expect(board()).toHaveAttribute("aria-readonly", "true");
  expect(bot.chooseMove).toHaveBeenCalledOnce();
});

test("BOARD-07: castling moves the rook too", async () => {
  const { click } = start(fakeBot(), { moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6"] });

  await click("e1", "g1");

  expect(square("g1")).toHaveAccessibleName("g1, white king");
  expect(square("f1")).toHaveAccessibleName("f1, white rook");
});

test("BOARD-07: en passant removes the pawn that was passed", async () => {
  const { click } = start(fakeBot(), { moves: ["e4", "a6", "e5", "d5"] });

  await click("e5", "d6");

  expect(square("d6")).toHaveAccessibleName("d6, white pawn");
  expect(square("d5")).toHaveAccessibleName("d5, empty");
});

test("BOARD-07, BOARD-10: a pawn is promoted to the chosen piece", async () => {
  const moves = ["a4", "b5", "axb5", "a6", "bxa6", "Bb7", "axb7", "Nc6"];
  const { user, click } = start(fakeBot(), { moves });

  await click("b7", "a8");
  await user.click(screen.getByRole("button", { name: "Knight" }));

  expect(square("a8")).toHaveAccessibleName("a8, white knight");
});

test("BOT-01: leaving the screen stops the bot's engine", () => {
  const bot = fakeBot();
  const { unmount } = start(bot, { playerColor: "b" });

  unmount();

  expect(bot.quit).toHaveBeenCalled();
});

// React runs effects twice in development, which must not move the bot twice.
test("BOARD-04: the bot moves once, without warnings, in React's strict mode", async () => {
  const warn = vi.spyOn(console, "warn");
  render(
    <StrictMode>
      <Play
        newSetup={() => SETUP}
        createBot={() => fakeBot("e2e4")}
        firstGame={{ playerColor: "b", moves: [] }}
      />
    </StrictMode>,
  );

  await announced("Bot played pawn to e4.");
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

test("BOT-12: if the engine fails, a message says so and the board stays closed", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const bot = fakeBot();
  bot.chooseMove = () => Promise.reject(new Error("crashed"));
  const { click } = start(bot);
  expect(screen.queryByText(/stopped working/)).not.toBeInTheDocument();

  await click("e2", "e4");

  expect(await screen.findByText(/stopped working/)).toHaveAttribute("role", "alert");
  expect(board()).toHaveAttribute("aria-readonly", "true");
  expect(warn).toHaveBeenCalledOnce();
  warn.mockRestore();
});

const newGameButton = () => screen.queryByRole("button", { name: "New game" });

// 1. f3 e5 2. g4 Qh4#
async function loseQuickly(bot: BotPolicy) {
  const view = start(bot, { moves: ["f3", "e5"] });
  await view.click("g2", "g4");
  await announced("Bot wins.");
  return view;
}

test("RULES-13: the result and a New game button appear only when the game ends", async () => {
  start(fakeBot());
  expect(newGameButton()).not.toBeInTheDocument();
  cleanup();

  await loseQuickly(fakeBot("d8h4"));

  expect(screen.getByText("Bot wins by checkmate.")).toBeInTheDocument();
  expect(newGameButton()).toBeInTheDocument();
});

test("RULES-01, FLOW-03: New game starts afresh with your color swapped", async () => {
  const bot = fakeBot("d8h4", "e2e4");
  const { user } = await loseQuickly(bot);

  await user.click(newGameButton()!);

  expect(screen.getAllByRole("gridcell")[0]).toHaveAccessibleName("h1, white rook");
  expect(newGameButton()).not.toBeInTheDocument();
  // The old engine is stopped, and focus moves to the new board.
  expect(bot.quit).toHaveBeenCalledOnce();
  expect(square("h8")).toHaveFocus();
  // You're Black now, so the bot starts.
  await announced("Bot played pawn to e4.");
  expect(square("g4")).toHaveAccessibleName("g4, empty");
});

test("RULES-14: each new game announces your color", async () => {
  const { user } = start(fakeBot("d8h4"), { moves: ["f3", "e5"] });
  await announced("New game. You play White.");

  await user.click(square("g2"));
  await user.click(square("g4"));
  await announced("Bot wins.");
  await user.click(newGameButton()!);

  await announced("New game. You play Black.");
});

describe("the clock", () => {
  // Faked so that minutes can pass at once, including for performance.now().
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"],
    });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const clock = () => screen.getByRole("timer");
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  function startTimed(bot: BotPolicy, moves: Game["moves"] = []) {
    render(
      <Play newSetup={() => SETUP} createBot={() => bot} firstGame={{ playerColor: "w", moves }} />,
    );
    // userEvent hangs on faked timers, so these are plain clicks.
    const move = (from: string, to: string) => {
      fireEvent.click(square(from));
      fireEvent.click(square(to));
    };
    return { move };
  }

  test("FLOW-06, CLOCK-01: your clock sits below the board, at 15:00", () => {
    startTimed(fakeBot());

    expect(clock()).toHaveTextContent("15:00");
    expect(screen.getByText("Your clock")).toBeInTheDocument();
    expect(board().compareDocumentPosition(clock())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  test("CLOCK-02, CLOCK-04: the clock counts down on your turn only", async () => {
    const { move } = startTimed(fakeBot("e7e5"));

    await wait(60_000);
    expect(clock()).toHaveTextContent("15:00");
    move("e2", "e4");
    await wait(1_000);
    await wait(60_000);
    expect(clock()).toHaveTextContent("14:00");

    // The bot never answers this one.
    move("d2", "d4");
    await wait(60_000);
    expect(clock()).toHaveTextContent("14:00");
  });

  test("CLOCK-01: a new game starts again at 15:00", async () => {
    const { move } = startTimed(fakeBot("e7e5", "d8h4"));
    move("f2", "f3");
    await wait(1_000);
    await wait(60_000);
    move("g2", "g4");
    await wait(1_000);
    expect(clock()).toHaveTextContent("14:00");

    fireEvent.click(newGameButton()!);

    expect(clock()).toHaveTextContent("15:00");
  });

  const FIFTEEN_MINUTES = 15 * 60_000;

  test("CLOCK-05, RULES-12, A11Y-10: at 0:00 the game ends and it's announced", async () => {
    const { move } = startTimed(fakeBot("e7e5"));
    move("e2", "e4");
    await wait(1_000);

    await wait(FIFTEEN_MINUTES);

    expect(clock()).toHaveTextContent("0:00");
    expect(announcement()).toHaveTextContent("Bot wins on time.");
    expect(screen.getByText("Bot wins on time.", { selector: ".game-over p" })).toBeVisible();
    expect(newGameButton()).toBeInTheDocument();
    expect(board()).toHaveAttribute("aria-readonly", "true");
  });

  test("CLOCK-05, RULES-12, A11Y-03: running out closes the promotion picker", async () => {
    const opening = ["a4", "b5", "axb5", "a6", "bxa6", "Bb7", "axb7", "Nc6"];
    const { move } = startTimed(fakeBot("h7h6"), opening);
    move("h2", "h3");
    await wait(1_000);
    move("b7", "a8");
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await wait(FIFTEEN_MINUTES);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // Focus goes back to the board instead of being lost with the picker.
    expect(square("a8")).toHaveFocus();
    expect(announcement()).toHaveTextContent("Bot wins on time.");
  });

  // A browser can delay timers, so a move can arrive before the clock is seen to be out.
  test("CLOCK-07: a move made after your time ran out isn't played", async () => {
    const { move } = startTimed(fakeBot("e7e5"));
    move("e2", "e4");
    await wait(1_000);
    const later = performance.now() + FIFTEEN_MINUTES;
    vi.spyOn(performance, "now").mockReturnValue(later);

    move("g1", "f3");

    expect(square("f3")).toHaveAccessibleName("f3, empty");
    expect(announcement()).toHaveTextContent("Bot wins on time.");
    vi.mocked(performance.now).mockRestore();
  });

  const warning = () => screen.getByTestId("clock-warning");
  const warningIcon = () => document.querySelector(".player-clock svg");

  /** Starts the clock running, half a second ago. */
  async function startRunning() {
    const view = startTimed(fakeBot("e7e5"));
    view.move("e2", "e4");
    await wait(1_000);
    return view;
  }

  // Another tab or app, a call or a locked screen all look like this to the page.
  function setVisibility(state: DocumentVisibilityState) {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    fireEvent(document, new Event("visibilitychange"));
  }

  test("CLOCK-09: time while the page is hidden isn't counted", async () => {
    await startRunning();

    setVisibility("hidden");
    // Longer than the time left, so it would otherwise be a loss.
    await wait(20 * 60_000);
    expect(announcement()).not.toHaveTextContent("on time");

    setVisibility("visible");
    await wait(60_000);
    expect(clock()).toHaveTextContent("14:00");
    vi.restoreAllMocks();
  });

  test("CLOCK-09: the bot stops thinking while hidden, and moves on return", async () => {
    const bot = fakeBot("e7e5", "e7e5");
    const { move } = startTimed(bot);
    move("e2", "e4");

    setVisibility("hidden");
    await wait(10_000);
    expect(bot.quit).toHaveBeenCalledOnce();
    expect(square("e5")).toHaveAccessibleName("e5, empty");

    setVisibility("visible");
    await wait(1_000);
    expect(square("e5")).toHaveAccessibleName("e5, black pawn");
    expect(clock()).toHaveTextContent("15:00");
    vi.restoreAllMocks();
  });

  test("CLOCK-09: a game opened in the background waits for you", async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    const bot = fakeBot("e2e4");
    render(
      <Play
        newSetup={() => SETUP}
        createBot={() => bot}
        firstGame={{ playerColor: "b", moves: [] }}
      />,
    );

    await wait(10_000);
    expect(bot.chooseMove).not.toHaveBeenCalled();

    setVisibility("visible");
    await wait(1_000);
    expect(square("e4")).toHaveAccessibleName("e4, white pawn");
    vi.restoreAllMocks();
  });

  test("RULES-08, CLOCK-05: your clock keeps running while Resign asks", async () => {
    await startRunning();
    fireEvent.click(resignButton()!);

    await wait(60_000);
    expect(clock()).toHaveTextContent("14:00");
    await wait(FIFTEEN_MINUTES);

    expect(dialog()).not.toBeInTheDocument();
    expect(announcement()).toHaveTextContent("Bot wins on time.");
    expect(newGameButton()).toHaveFocus();
  });

  test("A11Y-11: the time left is announced at 5:00, 1:00, 0:30 and 0:10", async () => {
    await startRunning();
    expect(warning()).toHaveAttribute("aria-live", "polite");
    expect(warning()).toBeEmptyDOMElement();

    await wait(10 * 60_000);
    expect(warning()).toHaveTextContent("5 minutes left on your clock.");
    await wait(4 * 60_000);
    expect(warning()).toHaveTextContent("1 minute left on your clock.");
    await wait(30_000);
    expect(warning()).toHaveTextContent("30 seconds left on your clock.");
    await wait(20_000);
    expect(warning()).toHaveTextContent("10 seconds left on your clock.");
    // The moves keep their own live region, so neither cuts the other off.
    expect(announcement()).toHaveTextContent("Bot played pawn to e5.");
  });

  test("CLOCK-08, A11Y-14: under 30 seconds the clock gets a warning icon", async () => {
    await startRunning();

    await wait(14 * 60_000 + 29_000);
    expect(clock()).toHaveTextContent("0:31");
    expect(warningIcon()).not.toBeInTheDocument();

    await wait(2_000);
    expect(clock()).toHaveTextContent("0:29");
    expect(warningIcon()).toHaveAttribute("aria-hidden", "true");
    expect(document.querySelector(".player-clock")).toHaveAttribute("data-low");
  });
});

const resignButton = () => screen.queryByRole("button", { name: "Resign" });
const dialog = () => screen.queryByRole("dialog", { name: "Resign this game?" });
const choice = (name: string) => within(dialog()!).getByRole("button", { name });

async function askToResign(user: ReturnType<typeof userEvent.setup>) {
  await user.click(resignButton()!);
}

test("FLOW-06, RULES-08, A11Y-03: Resign asks first, with Keep playing focused", async () => {
  const { user } = start(fakeBot());

  await askToResign(user);

  const buttons = within(dialog()!).getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual(["Keep playing", "Resign"]);
  expect(choice("Keep playing")).toHaveFocus();
});

test("RULES-08, A11Y-03: Keep playing goes back to the game", async () => {
  const { user } = start(fakeBot());
  await askToResign(user);

  await user.click(choice("Keep playing"));

  expect(dialog()).not.toBeInTheDocument();
  expect(resignButton()).toHaveFocus();
  expect(board()).not.toHaveAttribute("aria-readonly");
});

test("RULES-08, RULES-12, A11Y-10: confirming ends the game as a win for the bot", async () => {
  const { user } = start(fakeBot());
  await askToResign(user);

  await user.click(choice("Resign"));

  expect(dialog()).not.toBeInTheDocument();
  expect(screen.getByText("You resigned. Bot wins.", { selector: ".game-over p" })).toBeVisible();
  expect(announcement()).toHaveTextContent("You resigned. Bot wins.");
  expect(board()).toHaveAttribute("aria-readonly", "true");
  expect(resignButton()).not.toBeInTheDocument();
  expect(newGameButton()).toHaveFocus();
});

test("RULES-08, RULES-12: resigning on the bot's turn stops its move", async () => {
  const bot = fakeBot("e7e5");
  const { user, click } = start(bot);
  await click("e2", "e4");
  await askToResign(user);

  await user.click(choice("Resign"));
  // Longer than the bot takes to move.
  await new Promise((done) => setTimeout(done, 700));

  expect(square("e5")).toHaveAccessibleName("e5, empty");
  expect(announcement()).toHaveTextContent("You resigned. Bot wins.");
});

test("RULES-08: there's no Resign once the bot has stopped working", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const bot = fakeBot();
  bot.chooseMove = () => Promise.reject(new Error("crashed"));
  const { click } = start(bot);

  await click("e2", "e4");
  await screen.findByText(/stopped working/);

  expect(resignButton()).not.toBeInTheDocument();
  warn.mockRestore();
});

const moveList = () => screen.getByRole("list", { name: "Moves" });
const rows = () =>
  within(moveList())
    .queryAllByRole("listitem")
    .map((row) => row.textContent);
// On a phone, this is the line that opens the full list.
const summary = () => document.querySelector<HTMLElement>(".move-list summary")!;

test("FLOW-06, FLOW-14: the move list shows the game so far, numbered", async () => {
  const { click } = start(fakeBot("b8c6"), { moves: ["e4", "e5"] });

  await click("g1", "f3");
  await announced("Bot played knight to c6.");

  expect(rows()).toEqual(["1. e4 e5", "2. Nf3 Nc6"]);
  expect(within(moveList()).queryByRole("button")).not.toBeInTheDocument();
});

test("FLOW-14: a wide screen shows the whole list", () => {
  start(fakeBot(), { moves: ["e4", "e5", "Nf3", "Nc6"] });

  expect(moveList()).toBeVisible();
});

test("FLOW-14: a phone shows the latest move, and opens to the whole list", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const { user } = start(fakeBot(), { moves: ["e4", "e5", "Nf3", "Nc6"] });

  expect(summary()).toHaveTextContent("2… Nc6");
  expect(moveList()).not.toBeVisible();

  await user.click(summary());

  expect(moveList()).toBeVisible();
});

test("FLOW-14: before the first move the list says so", () => {
  start(fakeBot());

  expect(summary()).toHaveTextContent("No moves yet");
});
