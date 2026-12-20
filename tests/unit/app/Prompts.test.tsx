import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../../../src/app/App";
import type { PwaState } from "../../../src/app/pwa";
import { newClock } from "../../../src/game/clock";
import { playMove, type Turn } from "../../../src/game/playMove";
import { toRecord } from "../../../src/storage/gameRecord";
import { openGameRepository } from "../../../src/storage/gameRepository";
import { seedProfile } from "../seedProfile";
import { SETUP } from "../rated";

let factory: IDBFactory;
beforeEach(async () => {
  factory = new IDBFactory();
  await seedProfile(factory);
  localStorage.clear();
  vi.spyOn(Math, "random").mockReturnValue(0);
});

function open(path: string, state: PwaState) {
  const user = userEvent.setup();
  const pwa = { subscribe: () => () => {}, snapshot: () => state };
  const createBot = () => ({
    id: "fake@1",
    chooseMove: () => new Promise<{ move: string; thinkMs: number }>(() => {}),
    quit: () => {},
  });
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App createBot={createBot} factory={factory} pwa={pwa} />
    </MemoryRouter>,
  );
  const press = async (name: string) => user.click(await screen.findByRole("button", { name }));
  return { user, press, unmount: view.unmount };
}

async function storeUnfinished() {
  const turn: Turn = { game: { playerColor: "w", moves: [] }, clock: newClock() };
  const first = playMove(turn, { from: "e2", to: "e4" }, 0);
  const games = await openGameRepository({ factory });
  await games.saveGame(toRecord(first, { id: "now", startedAt: 0, savedAt: 0, ...SETUP }, 0));
  games.close();
}

const reloadButton = () => screen.queryByRole("button", { name: "Reload" });
const newGame = () => screen.findByRole("button", { name: "New game" });

test("PWA-03: a new version is announced, with a Reload button", async () => {
  const update = vi.fn();
  const { press } = open("/", { update });

  expect(await screen.findByText("New version available")).toBeInTheDocument();
  await press("Reload");

  expect(update).toHaveBeenCalled();
});

test("PWA-03: hidden during a game, even before its first move", async () => {
  const { press, user } = open("/", { update: () => {} });
  await press("New game");
  await screen.findByRole("grid");
  expect(reloadButton()).not.toBeInTheDocument();

  await press("Resign");
  await user.click(
    within(await screen.findByRole("dialog")).getByRole("button", { name: "Resign" }),
  );

  expect(await screen.findByRole("button", { name: "Reload" })).toBeInTheDocument();
});

test("PWA-03: hidden while a game is waiting to be resumed", async () => {
  await storeUnfinished();
  const { press, user } = open("/", { update: () => {} });
  await screen.findByRole("button", { name: "Resume" });
  expect(reloadButton()).not.toBeInTheDocument();

  await press("Resign");
  await user.click(
    within(await screen.findByRole("dialog")).getByRole("button", { name: "Resign" }),
  );

  expect(await screen.findByRole("button", { name: "Reload" })).toBeInTheDocument();
});

test("PWA-04: Home suggests installing, and recommends a backup", async () => {
  const install = vi.fn();
  const { press } = open("/", { install: { kind: "button", install } });

  const suggestion = await screen.findByRole("region", { name: "Install Spar" });
  expect(suggestion).toHaveTextContent(
    "Install Spar to keep your saved games safe. It's a good idea to save a backup in Settings too.",
  );
  await press("Install");

  expect(install).toHaveBeenCalled();
});

test("PWA-04: on an iPhone it gives the steps, and no Install button", async () => {
  open("/", { install: { kind: "ios" } });

  const suggestion = await screen.findByRole("region", { name: "Install Spar" });
  expect(suggestion).toHaveTextContent(
    "To install Spar and keep your saved games safe, tap Share, then Add to Home Screen.",
  );
  expect(suggestion).toHaveTextContent(
    "The installed app starts with no games. To bring yours, save a backup in Settings here, then restore it there.",
  );
  expect(screen.queryByRole("button", { name: "Install" })).not.toBeInTheDocument();
});

test("PWA-04, A11Y-03: dismissed for good, and focus moves to New game", async () => {
  const state: PwaState = { install: { kind: "ios" } };
  const first = open("/", state);

  await first.press("Don't show again");

  expect(screen.queryByRole("region", { name: "Install Spar" })).not.toBeInTheDocument();
  expect(await newGame()).toHaveFocus();
  first.unmount();
  open("/", state);
  await newGame();
  expect(screen.queryByRole("region", { name: "Install Spar" })).not.toBeInTheDocument();
});

test("PWA-04: nothing is suggested when Spar can't be installed", async () => {
  open("/", {});

  await newGame();

  expect(screen.queryByRole("region", { name: "Install Spar" })).not.toBeInTheDocument();
});
