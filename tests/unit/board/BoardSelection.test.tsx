import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { expect, test, vi } from "vitest";
import { Board } from "../../../src/board/Board";

// White: king e1, bishop e2 (pinned by the rook), pawn d4. Black: rook e8, pawn c5, king a8.
const PINNED_BISHOP = "k3r3/8/8/2p5/3P4/8/4B3/4K3 w - - 0 1";

function setup(position = DEFAULT_POSITION) {
  const onMove = vi.fn();
  render(
    <Board
      position={position}
      orientation="w"
      legalMoves={new Chess(position).moves({ verbose: true })}
      inputEnabled
      onMove={onMove}
    />,
  );
  return { onMove, user: userEvent.setup() };
}

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const selected = () =>
  screen.queryAllByRole("gridcell", { selected: true }).map((cell) => cell.dataset.square);
const marked = (kind = "") =>
  [...document.querySelectorAll<HTMLElement>(kind ? `[data-marker="${kind}"]` : "[data-marker]")]
    .map((cell) => cell.dataset.square)
    .sort();

test("BOARD-03: selecting a piece highlights it and marks its legal destinations", async () => {
  const { user } = setup();

  await user.click(square("g1"));

  expect(selected()).toEqual(["g1"]);
  expect(marked()).toEqual(["f3", "h3"]);
  expect(square("f3")).toHaveAccessibleDescription("Legal move");
  expect(square("e4")).toHaveAccessibleDescription("");
});

test("BOARD-03, A11Y-14: a capture is marked differently from a move", async () => {
  const { user } = setup(PINNED_BISHOP);

  await user.click(square("d4"));

  expect(marked("move")).toEqual(["d5"]);
  expect(marked("capture")).toEqual(["c5"]);
});

test("BOARD-03: a piece with no legal moves is selected, with nothing marked", async () => {
  const { user } = setup(PINNED_BISHOP);

  await user.click(square("e2"));

  expect(selected()).toEqual(["e2"]);
  expect(marked()).toEqual([]);
});

test("BOARD-03: the other side's pieces can't be selected", async () => {
  const { user } = setup();

  await user.click(square("e7"));
  expect(selected()).toEqual([]);

  await user.click(square("e2"));
  expect(selected()).toEqual(["e2"]);
});

test("BOARD-04, A11Y-06: clicking a marked destination makes the move", async () => {
  const { user, onMove } = setup();

  await user.click(square("e2"));
  await user.click(square("e4"));

  expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: "e2", to: "e4" });
  expect(selected()).toEqual([]);
  expect(marked()).toEqual([]);
});

test("BOARD-05: selecting the same piece again clears the selection", async () => {
  const { user } = setup();

  await user.click(square("e2"));
  expect(selected()).toEqual(["e2"]);
  await user.click(square("e2"));

  expect(selected()).toEqual([]);
  expect(marked()).toEqual([]);
});

test("BOARD-05: selecting a square that isn't a destination clears the selection", async () => {
  const { user, onMove } = setup();

  await user.click(square("e2"));
  expect(selected()).toEqual(["e2"]);
  await user.click(square("e5"));

  expect(selected()).toEqual([]);
  expect(onMove).not.toHaveBeenCalled();
});

test("BOARD-05: selecting another of your pieces moves the selection to it", async () => {
  const { user } = setup();

  await user.click(square("e2"));
  await user.click(square("g1"));

  expect(selected()).toEqual(["g1"]);
  expect(marked()).toEqual(["f3", "h3"]);
});

test.each(["{Enter}", " "])("A11Y-02: %j selects a piece, then its destination", async (key) => {
  const { user, onMove } = setup();

  await user.tab(); // a1
  await user.keyboard(`{ArrowRight>4/}{ArrowUp}${key}{ArrowUp>2/}${key}`);

  expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: "e2", to: "e4" });
});

test("A11Y-02: Escape clears the selection", async () => {
  const { user } = setup();

  await user.click(square("e2"));
  expect(selected()).toEqual(["e2"]);
  await user.keyboard("{Escape}");

  expect(selected()).toEqual([]);
});
