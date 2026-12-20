import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../../../src/app/App";
import { openGameRepository } from "../../../src/storage/gameRepository";
import { seedProfile } from "../seedProfile";

const DAY = 24 * 60 * 60_000;
const LEVELS: [label: string, rating: number][] = [
  ["I'm learning how the pieces move", 800],
  ["I play casually", 1200],
  ["I play regularly or in a club", 1600],
  ["Not sure", 1000],
];

let factory: IDBFactory;
beforeEach(() => {
  factory = new IDBFactory();
});
afterEach(() => {
  vi.restoreAllMocks();
});

function open(path = "/") {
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
  return { user, press };
}

const welcome = () => screen.findByRole("heading", { level: 2, name: "Welcome" });
const newGame = () => screen.findByRole("button", { name: "New game" });

async function storedProfile() {
  const games = await openGameRepository({ factory });
  const profile = await games.getProfile();
  games.close();
  return profile;
}

test("FLOW-01, RATING-01, A11Y-12: with no rating, Welcome asks how much you've played", async () => {
  open();

  expect(await welcome()).toBeInTheDocument();
  expect(document.title).toBe("Welcome · Spar");
  expect(screen.getByText("How much chess have you played?")).toBeInTheDocument();
  expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(
    LEVELS.map(([label]) => label),
  );
  expect(screen.getByRole("main")).not.toHaveTextContent(/\d/);
  expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
});

test.each(["/settings", "/games", "/games/missing", "/play"])(
  "FLOW-01: with no rating, %s shows Welcome",
  async (path) => {
    open(path);

    expect(await welcome()).toBeInTheDocument();
  },
);

test.each(LEVELS)(
  'RATING-01, RATING-02, FLOW-01, A11Y-03: "%s" starts you at %i and goes Home',
  async (label, rating) => {
    const { press } = open();

    await press(label);

    expect(await newGame()).toHaveFocus();
    expect(await storedProfile()).toEqual({ rating, rd: 350, volatility: 0.06, gamesPlayed: 0 });
  },
);

test.each(["/", "/welcome"])("FLOW-01: with a rating, %s shows Home", async (path) => {
  await seedProfile(factory);

  open(path);

  expect(await newGame()).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Welcome" })).not.toBeInTheDocument();
});

test("FLOW-02, RATING-06: Home says while your level is still being found", async () => {
  await seedProfile(factory, { rd: 110.1 });

  open();

  expect(await screen.findByText("Rating: 1200 · still finding your level")).toBeInTheDocument();
});

test("FLOW-02, RATING-06, RATING-09: a settled rating is a whole number on its own", async () => {
  await seedProfile(factory, { rating: 1462.6, rd: 110 });

  open();

  expect(await screen.findByText("Rating: 1463")).toBeInTheDocument();
});

test("RATING-05: after a long break, your level is being found again", async () => {
  await seedProfile(factory, { rd: 100, lastPlayedAt: Date.now() - 1000 * DAY });

  open();

  expect(await screen.findByText("Rating: 1200 · still finding your level")).toBeInTheDocument();
});

test("STORE-11: a rating that can't be saved lasts for the visit, and you're told", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("No", "UnknownError");
  });
  const { press } = open();

  await press("I play casually");

  expect(await screen.findByText("Rating: 1200 · still finding your level")).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Your rating couldn't be saved.");
});

test("STORE-11: a rating that can't be loaded isn't overwritten", async () => {
  await seedProfile(factory, { rating: 1700 });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const get = IDBObjectStore.prototype.get;
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(function (
    this: IDBObjectStore,
    key,
  ) {
    if (this.name === "profile") throw new DOMException("No", "UnknownError");
    return get.call(this, key);
  });
  const { press } = open();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your saved games couldn't be loaded.",
  );
  await press("I play casually");

  expect(await screen.findByText("Rating: 1200 · still finding your level")).toBeInTheDocument();
  vi.restoreAllMocks();
  expect((await storedProfile())?.rating).toBe(1700);
});
