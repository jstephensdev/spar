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

test("PWA-04: Settings suggests installing, and says nothing about storage", async () => {
  const install = vi.fn();
  const { press } = open("/settings", { install: { kind: "button", install } });

  const suggestion = await screen.findByRole("region", { name: "Install Spar" });
  expect(suggestion).toHaveTextContent(
    "Spar can be installed to feel more like an app, with its own icon and window. It also works offline, but it's still a website, not a native app.",
  );
  expect(suggestion).not.toHaveTextContent(/backup|games|saved|storage/i);
  await press("Install");

  expect(install).toHaveBeenCalled();
});

test("PWA-04: on an iPhone it gives the steps, and no Install button", async () => {
  open("/settings", { install: { kind: "ios" } });

  const suggestion = await screen.findByRole("region", { name: "Install Spar" });
  expect(suggestion).toHaveTextContent(
    "To install Spar as an app that works offline, tap Share, then Add to Home Screen.",
  );
  expect(screen.queryByRole("button", { name: "Install" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Don't show again" })).not.toBeInTheDocument();
});

test("PWA-04: Home doesn't suggest installing", async () => {
  open("/", { install: { kind: "button", install: () => {} } });

  await newGame();

  expect(screen.queryByRole("region", { name: "Install Spar" })).not.toBeInTheDocument();
});

test("PWA-04: nothing is suggested when Spar can't be installed", async () => {
  open("/settings", {});

  await screen.findByRole("heading", { name: "Settings" });

  expect(screen.queryByRole("region", { name: "Install Spar" })).not.toBeInTheDocument();
});
