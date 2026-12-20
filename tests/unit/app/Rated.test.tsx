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

function open(bot: BotPolicy = fakeBot()) {
  const user = userEvent.setup();
  const view = render(
    <MemoryRouter initialEntries={["/"]}>
      <App createBot={() => bot} factory={factory} />
    </MemoryRouter>,
  );
  const press = async (name: string) => user.click(await screen.findByRole("button", { name }));
  const move = async (from: string, to: string) => {
    await user.click(square(from));
    await user.click(square(to));
  };
  const goHome = async () => user.click(screen.getByRole("link", { name: "Home" }));
  const confirmResign = async () =>
    user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Resign" }));
  const resign = async () => {
    await press("Resign");
    await confirmResign();
  };
  return { user, press, move, goHome, resign, confirmResign, unmount: view.unmount };
}

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const announced = (text: string) =>
  vi.waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(text), { timeout: 2000 });

async function stored() {
  const games = await openGameRepository({ factory });
  const result = {
    current: await games.getInProgressGame(),
    finished: await games.listGames(),
    profile: (await games.getProfile()) as PlayerProfile,
  };
  games.close();
  return result;
}

/** Waits until this many games are finished. */
const finished = (count: number) =>
  vi.waitFor(async () => {
    const result = await stored();
    expect(result.finished).toHaveLength(count);
    return result;
  });

test("FLOW-05, BOT-05, BOT-08: a new player's game is a warm-up, and is stored so", async () => {
  await seedProfile(factory);
  const bot = fakeBot("e7e5");
  const { press, move } = open(bot);

  await press("New game");
  await screen.findByRole("grid");
  await move("e2", "e4");
  await announced("Bot played pawn to e5.");

  expect(bot.chooseMove.mock.calls[0]![0]).toMatchObject({
    moves: ["e2e4"],
    targetRating: 1200,
  });
  await vi.waitFor(async () =>
    expect((await stored()).current).toMatchObject({
      mode: "warmup",
      playerRatingBefore: 1200,
      playerRdBefore: 350,
      botTargetRating: 1200,
      botRating: 1200,
      botRd: 150,
      botPolicyId: "multipv-softmax@1",
      seed: 0,
    }),
  );
});

test("FLOW-05, BOT-05: a settled player's game is a spar, a bit stronger", async () => {
  await seedProfile(factory, { rd: 60 });
  const bot = fakeBot("e7e5");
  const { press, move } = open(bot);

  await press("New game");
  await screen.findByRole("grid");
  await move("e2", "e4");
  await announced("Bot played pawn to e5.");

  expect(bot.chooseMove.mock.calls[0]![0]).toMatchObject({ targetRating: 1275 });
});

test("RATING-03, RATING-08: resigning lowers your rating, which Home shows", async () => {
  await seedProfile(factory);
  const { press, goHome, resign } = open();
  await press("New game");
  await screen.findByRole("grid");

  await resign();

  const { profile, finished: games } = await finished(1);
  expect(profile.rating).toBeLessThan(1200);
  expect(profile.rd).toBeLessThan(350);
  expect(profile.gamesPlayed).toBe(1);
  expect(profile.lastPlayedAt).toBeDefined();
  expect(games[0]).toMatchObject({ playerRatingBefore: 1200, playerRatingAfter: profile.rating });
  await goHome();
  expect(
    await screen.findByText(`Rating: ${Math.round(profile.rating)} · still finding your level`),
  ).toBeInTheDocument();
});

test("RATING-03: checkmating the bot raises your rating", async () => {
  await seedProfile(factory);
  const { press, move } = open(fakeBot("e7e5", "b8c6", "g8f6"));
  await press("New game");
  await screen.findByRole("grid");
  await move("e2", "e4");
  await announced("Bot played pawn to e5.");
  await move("f1", "c4");
  await announced("Bot played knight to c6.");
  await move("d1", "h5");
  await announced("Bot played knight to f6.");
  await move("h5", "f7");

  expect((await finished(1)).profile.rating).toBeGreaterThan(1200);
});

test("RATING-03: the next game starts from the new rating", async () => {
  await seedProfile(factory);
  const bot = fakeBot();
  const { press, resign, move } = open(bot);
  await press("New game");
  await screen.findByRole("grid");
  await resign();
  const { profile } = await finished(1);

  // As Black this time, so the bot moves first.
  await press("New game");

  await vi.waitFor(() => expect(bot.chooseMove).toHaveBeenCalled(), { timeout: 2000 });
  expect(bot.chooseMove.mock.calls.at(-1)![0].targetRating).toBe(Math.round(profile.rating));
  expect(move).toBeDefined();
});

test("RATING-03, FLOW-10: resigning from Home counts too, before the next game", async () => {
  await seedProfile(factory);
  const bot = fakeBot("e7e5");
  const { press, move, goHome, confirmResign } = open(bot);
  await press("New game");
  await screen.findByRole("grid");
  await move("e2", "e4");
  await announced("Bot played pawn to e5.");
  await goHome();

  await press("New game");
  await confirmResign();

  await screen.findByRole("grid");
  const { profile, finished: games } = await finished(1);
  expect(profile.rating).toBeLessThan(1200);
  expect(games[0]).toMatchObject({ playerRatingAfter: profile.rating });
  await vi.waitFor(() => expect(bot.chooseMove).toHaveBeenCalledTimes(2), { timeout: 2000 });
  expect(bot.chooseMove.mock.calls[1]![0].targetRating).toBe(Math.round(profile.rating));
});

test("BOT-07, BOT-08: a resumed game keeps the bot it started with", async () => {
  await seedProfile(factory);
  const first = open(fakeBot("e7e5"));
  await first.press("New game");
  await screen.findByRole("grid");
  await first.move("e2", "e4");
  await announced("Bot played pawn to e5.");
  await vi.waitFor(async () => expect((await stored()).current?.pgn).toContain("e5"));
  first.unmount();
  // The rating and difficulty have changed since, such as by a restored backup.
  await seedProfile(factory, { rating: 2000, mode: "challenge" });

  const bot = fakeBot("b8c6");
  const second = open(bot);
  await second.press("Resume");
  await second.move("g1", "f3");

  await announced("Bot played knight to c6.");
  expect(bot.chooseMove.mock.calls[0]![0].targetRating).toBe(1200);
});

test("STORE-11: a game that can't be saved leaves your rating as it was", async () => {
  await seedProfile(factory);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { press, resign, goHome } = open();
  await press("New game");
  await screen.findByRole("grid");
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("No", "UnknownError");
  });

  await resign();

  expect(await screen.findByText("Your game couldn't be saved.")).toBeInTheDocument();
  await goHome();
  expect(await screen.findByText("Rating: 1200 · still finding your level")).toBeInTheDocument();
});

test("BOT-12: a game the bot fails in doesn't change your rating", async () => {
  await seedProfile(factory);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const failing = { ...fakeBot(), chooseMove: () => Promise.reject(new Error("crashed")) };
  const { press, move } = open(failing);
  await press("New game");
  await screen.findByRole("grid");

  await move("e2", "e4");

  expect(
    await screen.findByText(/The bot stopped working\./, {}, { timeout: 2000 }),
  ).toBeInTheDocument();
  expect((await stored()).profile).toMatchObject({ rating: 1200, gamesPlayed: 0 });
});
