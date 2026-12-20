import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../../../src/app/App";
import type { BotPolicy } from "../../../src/engine/botPolicy";
import { openGameRepository } from "../../../src/storage/gameRepository";
import type { PlayerProfile } from "../../../src/storage/profile";
import { seedProfile } from "../seedProfile";

let factory: IDBFactory;
beforeEach(() => {
  factory = new IDBFactory();
  // The first game is as White.
  vi.spyOn(Math, "random").mockReturnValue(0);
});
afterEach(() => {
  vi.restoreAllMocks();
});

// A bot that answers with these moves, then never answers again.
function fakeBot(...moves: string[]) {
  return {
    id: "fake@1",
    chooseMove: vi.fn<BotPolicy["chooseMove"]>(() => {
      const move = moves.shift();
      return move ? Promise.resolve({ move, thinkMs: 0 }) : new Promise(() => {});
    }),
    quit: () => {},
  };
}

function open(bot: BotPolicy = fakeBot(), path = "/") {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <App createBot={() => bot} factory={factory} />
    </MemoryRouter>,
  );
  const press = async (name: string) => user.click(await screen.findByRole("button", { name }));
  const follow = async (name: string) => user.click(await screen.findByRole("link", { name }));
  const choose = async (name: RegExp) => user.click(await screen.findByRole("radio", { name }));
  /** Starts a game and plays these moves, waiting for each of the bot's replies. */
  const play = async (...moves: [from: string, to: string][]) => {
    await press("New game");
    await screen.findByRole("grid");
    for (const [from, to] of moves) {
      await vi.waitFor(
        () => expect(screen.getByRole("grid")).not.toHaveAttribute("aria-readonly"),
        { timeout: 2000 },
      );
      await user.click(square(from));
      await user.click(square(to));
    }
  };
  const resign = async () => {
    await press("Resign");
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Resign" }),
    );
  };
  return { user, press, follow, choose, play, resign };
}

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const gameOver = () =>
  screen.findByRole("heading", { level: 2, name: "Game over" }, { timeout: 2000 });
const ratingLine = () => screen.findByText(/^Your rating:/, {}, { timeout: 2000 });

async function storedProfile() {
  const games = await openGameRepository({ factory });
  const profile = (await games.getProfile()) as PlayerProfile;
  games.close();
  return profile;
}

const SCHOLARS_MATE: [string, string][] = [
  ["e2", "e4"],
  ["f1", "c4"],
  ["d1", "h5"],
  ["h5", "f7"],
];

test("FLOW-07, FLOW-08, A11Y-12: Game over shows the result, the rating change and the difficulty", async () => {
  await seedProfile(factory);
  const { play, resign } = open();
  await play();

  await resign();

  expect(await gameOver()).toBeInTheDocument();
  expect(document.title).toBe("Game over · Spar");
  expect(screen.getByText("You resigned. Bot wins.", { selector: ".game-over p" })).toBeVisible();
  const line = await ratingLine();
  const after = Math.round((await storedProfile()).rating);
  expect(line).toHaveTextContent(
    `Your rating: 1200 → ${after} (down ${1200 - after}) · still finding your level`,
  );
  expect(screen.getByText("Difficulty: Warm-up")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New game" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Replay" })).toBeInTheDocument();
  // The finished game is still there to look at.
  expect(screen.getByRole("grid")).toBeInTheDocument();
  expect(screen.getByRole("timer")).toBeInTheDocument();
});

test("FLOW-07: a win by a settled player goes up, with nothing about finding the level", async () => {
  await seedProfile(factory, { rd: 60 });
  const { play } = open(fakeBot("e7e5", "b8c6", "g8f6"));

  await play(...SCHOLARS_MATE);

  const line = await ratingLine();
  const after = Math.round((await storedProfile()).rating);
  expect(after).toBeGreaterThan(1200);
  expect(line.textContent).toBe(`Your rating: 1200 → ${after} (up ${after - 1200})`);
  expect(screen.getByText("Difficulty: Spar")).toBeInTheDocument();
});

test("FLOW-07: a draw with a bot of your strength changes nothing", async () => {
  await seedProfile(factory);
  // The knights go out and back twice, which repeats the start a third time.
  const { play } = open(fakeBot("g8f6", "f6g8", "g8f6", "f6g8"));
  const out: [string, string] = ["g1", "f3"];
  const back: [string, string] = ["f3", "g1"];

  await play(out, back, out, back);

  expect(await ratingLine()).toHaveTextContent("Your rating: 1200 → 1200 (no change)");
});

test("A11Y-10: the result and the rating change are announced", async () => {
  await seedProfile(factory);
  const { play, resign } = open();
  await play();

  await resign();

  await ratingLine();
  const after = Math.round((await storedProfile()).rating);
  expect(screen.getByRole("status")).toHaveTextContent(
    `You resigned. Bot wins. Your rating went down ${1200 - after}, from 1200 to ${after}.`,
  );
});

test("FLOW-07, STORE-11: a rating that couldn't be saved isn't shown as changed", async () => {
  await seedProfile(factory);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { play, resign } = open();
  await play();
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("No", "UnknownError");
  });

  await resign();

  expect(await gameOver()).toBeInTheDocument();
  expect(await screen.findByText("Your game couldn't be saved.")).toBeInTheDocument();
  expect(screen.queryByText(/^Your rating:/)).not.toBeInTheDocument();
});

test("A11Y-12: a new game from Game over is Play again", async () => {
  await seedProfile(factory);
  const { play, resign, press } = open();
  await play();
  await resign();
  await gameOver();

  await press("New game");

  expect(screen.queryByRole("heading", { name: "Game over" })).not.toBeInTheDocument();
  expect(document.title).toBe("Play · Spar");
});

test.each([
  ["Warm-up", {}],
  ["Spar", { rd: 60 }],
  ["Challenge", { mode: "challenge" as const }],
])("FLOW-08, FLOW-05: Home says the difficulty is %s", async (name, profile) => {
  await seedProfile(factory, profile);

  open();

  expect(await screen.findByText(`Difficulty: ${name}`)).toBeInTheDocument();
});

test.each([
  [{}, /^Warm-up/],
  [{ rd: 60 }, /^Spar/],
])("FLOW-04, FLOW-05: Settings offers three difficulties, for %j", async (profile, chosen) => {
  await seedProfile(factory, profile);

  open(fakeBot(), "/settings");

  const group = await screen.findByRole("group", { name: "Difficulty" });
  const radios = within(group).getAllByRole("radio");
  expect(radios).toHaveLength(3);
  expect(radios[0]).toHaveAccessibleName("Warm-up: about your level");
  expect(radios[1]).toHaveAccessibleName("Spar: a bit stronger than you");
  expect(radios[2]).toHaveAccessibleName("Challenge: much stronger than you");
  expect(within(group).getByRole("radio", { name: chosen })).toBeChecked();
});

test("FLOW-04, FLOW-05: a chosen difficulty is remembered", async () => {
  await seedProfile(factory);
  const { choose, follow } = open(fakeBot(), "/settings");

  await choose(/^Challenge/);

  expect(screen.getByRole("radio", { name: /^Challenge/ })).toBeChecked();
  await vi.waitFor(async () => expect((await storedProfile()).mode).toBe("challenge"));
  await follow("Spar");
  expect(await screen.findByText("Difficulty: Challenge")).toBeInTheDocument();
});

test("FLOW-12: a difficulty changed during a game applies from the next one", async () => {
  await seedProfile(factory);
  const bot = fakeBot("e7e5", "b8c6");
  const { play, follow, choose, press, resign, user } = open(bot);
  await play(["e2", "e4"]);
  await vi.waitFor(
    () => expect(screen.getByRole("status")).toHaveTextContent("Bot played pawn to e5."),
    { timeout: 2000 },
  );

  await follow("Spar");
  await follow("Settings");
  await choose(/^Challenge/);
  await follow("Spar");
  await press("Resume");
  await vi.waitFor(() => expect(screen.getByRole("grid")).not.toHaveAttribute("aria-readonly"), {
    timeout: 2000,
  });
  await user.click(square("g1"));
  await user.click(square("f3"));

  await vi.waitFor(() => expect(bot.chooseMove).toHaveBeenCalledTimes(2), { timeout: 2000 });
  expect(bot.chooseMove.mock.calls[1]![0].targetRating).toBe(1200);
  await resign();
  await ratingLine();
  const rating = (await storedProfile()).rating;
  // As Black this time, so the bot moves at once.
  await press("New game");
  await vi.waitFor(() => expect(bot.chooseMove).toHaveBeenCalledTimes(3), { timeout: 2000 });
  expect(bot.chooseMove.mock.calls[2]![0].targetRating).toBe(Math.round(rating + 175));
});

test("STORE-11: a difficulty that can't be saved lasts for the visit, and you're told", async () => {
  await seedProfile(factory);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { choose, follow } = open(fakeBot(), "/settings");
  await screen.findByRole("group", { name: "Difficulty" });
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("No", "UnknownError");
  });

  await choose(/^Challenge/);

  expect(await screen.findByText("Your difficulty couldn't be saved.")).toBeInTheDocument();
  await follow("Spar");
  expect(await screen.findByText("Difficulty: Challenge")).toBeInTheDocument();
});
