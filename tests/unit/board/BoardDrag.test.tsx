import { fireEvent, render, screen } from "@testing-library/react";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { beforeEach, expect, test, vi } from "vitest";
import { Board } from "../../../src/board/Board";

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const selected = () =>
  screen.queryAllByRole("gridcell", { selected: true }).map((cell) => cell.dataset.square);
const dragging = () => document.querySelector<HTMLElement>("[data-dragging]")?.dataset.square;

// jsdom has no layout, so the tests say which square is under the pointer.
let under: string | null = null;
beforeEach(() => {
  document.elementFromPoint = () => (under ? square(under) : document.body);
});

function setup({ position = DEFAULT_POSITION, inputEnabled = true } = {}) {
  const onMove = vi.fn();
  render(
    <Board
      position={position}
      orientation="w"
      legalMoves={new Chess(position).moves({ verbose: true })}
      inputEnabled={inputEnabled}
      onMove={onMove}
    />,
  );
  return { onMove };
}

const pointer = { pointerId: 1, button: 0, isPrimary: true };

/** Presses on one square and moves away from it, without letting go. */
function drag(from: string, to: string | null) {
  fireEvent.pointerDown(square(from), { ...pointer, clientX: 10, clientY: 10 });
  under = to;
  fireEvent.pointerMove(square(from), { ...pointer, clientX: 60, clientY: 90 });
}

function release(from: string) {
  fireEvent.pointerUp(square(from), { ...pointer, clientX: 60, clientY: 90 });
  // A browser can follow a drag with a click on the square it started from.
  fireEvent.click(square(from));
}

test("BOARD-06: while dragging, the piece follows and destinations are marked", () => {
  setup();

  drag("e2", "e4");

  expect(dragging()).toBe("e2");
  expect(square("e2").style.getPropertyValue("--drag-x")).toBe("50px");
  expect(square("e2").style.getPropertyValue("--drag-y")).toBe("80px");
  expect(selected()).toEqual(["e2"]);
  expect(square("e4")).toHaveAttribute("data-marker", "move");
});

test("BOARD-06: dropping on a legal destination makes the move", () => {
  const { onMove } = setup();

  drag("e2", "e4");
  release("e2");

  expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: "e2", to: "e4" });
  expect(dragging()).toBeUndefined();
  expect(selected()).toEqual([]);
  expect(square("e4")).toHaveFocus();
});

test.each([
  ["an illegal square", "e5"],
  ["off the board", null],
])("BOARD-06: dropping on %s returns the piece", (_, to) => {
  const { onMove } = setup();

  drag("e2", to);
  release("e2");

  expect(onMove).not.toHaveBeenCalled();
  expect(dragging()).toBeUndefined();
  expect(selected()).toEqual([]);
});

test("BOARD-06: dropping back where it started keeps it selected", () => {
  const { onMove } = setup();

  drag("e2", "e2");
  expect(dragging()).toBe("e2");
  release("e2");

  expect(onMove).not.toHaveBeenCalled();
  expect(selected()).toEqual(["e2"]);
});

test("BOARD-06: an interrupted drag returns the piece", () => {
  const { onMove } = setup();

  drag("e2", "e4");
  expect(dragging()).toBe("e2");
  fireEvent.pointerCancel(square("e2"), pointer);

  expect(onMove).not.toHaveBeenCalled();
  expect(dragging()).toBeUndefined();
});

test.each([
  ["the other side's piece", "e7", {}],
  ["a piece while input is disabled", "e2", { inputEnabled: false }],
])("BOARD-06, BOARD-11: %s can't be dragged", (_, from, options) => {
  const { onMove } = setup(options);

  drag(from, "e4");
  expect(dragging()).toBeUndefined();
  release(from);
  expect(onMove).not.toHaveBeenCalled();

  // Your own piece can be dragged, unless input is off.
  drag("e2", "e4");
  expect(dragging()).toBe("inputEnabled" in options ? undefined : "e2");
});

test("A11Y-06: a tap with a slight wobble still selects, then moves", () => {
  const { onMove } = setup();
  const tap = (name: string) => {
    fireEvent.pointerDown(square(name), { ...pointer, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(square(name), { ...pointer, clientX: 12, clientY: 11 });
    fireEvent.pointerUp(square(name), { ...pointer, clientX: 12, clientY: 11 });
    fireEvent.click(square(name));
  };

  tap("e2");
  expect(selected()).toEqual(["e2"]);
  tap("e4");

  expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: "e2", to: "e4" });
});

test("BOARD-06, BOARD-10: dragging a pawn to the last rank opens the picker", () => {
  setup({ position: "7k/4P3/8/8/8/8/8/4K3 w - - 0 1" });

  drag("e7", "e8");
  release("e7");

  expect(screen.getByRole("dialog", { name: "Promote pawn to" })).toBeInTheDocument();
});
