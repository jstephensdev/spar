import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { expect, test, vi } from "vitest";
import { Board } from "../../../src/board/Board";

function setup() {
  const onMove = vi.fn();
  const board = (inputEnabled: boolean) => (
    <Board
      position={DEFAULT_POSITION}
      orientation="w"
      legalMoves={new Chess().moves({ verbose: true })}
      inputEnabled={inputEnabled}
      onMove={onMove}
    />
  );
  return { onMove, board, user: userEvent.setup() };
}

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const selected = () => screen.queryAllByRole("gridcell", { selected: true });
const marked = () => document.querySelectorAll("[data-marker]");

test("BOARD-11: with input disabled, clicking selects and moves nothing", async () => {
  const { board, user, onMove } = setup();
  render(board(false));

  await user.click(square("e2"));
  expect(selected()).toHaveLength(0);
  expect(marked()).toHaveLength(0);

  await user.click(square("e4"));
  expect(onMove).not.toHaveBeenCalled();
});

test("BOARD-11: with input disabled, you can still move around but not select", async () => {
  const { board, user } = setup();
  render(board(false));

  await user.tab(); // a1
  await user.keyboard("{ArrowRight>4/}{ArrowUp}{Enter}");

  expect(square("e2")).toHaveFocus();
  expect(selected()).toHaveLength(0);
});

test("BOARD-11: disabling input removes a selection already showing", async () => {
  const { board, user } = setup();
  const { rerender } = render(board(true));
  await user.click(square("e2"));
  expect(selected()).toHaveLength(1);

  rerender(board(false));

  expect(selected()).toHaveLength(0);
  expect(marked()).toHaveLength(0);
});

test("BOARD-11: screen readers are told the board is read-only", () => {
  const { board } = setup();
  const { rerender } = render(board(true));
  const grid = screen.getByRole("grid");
  expect(grid).not.toHaveAttribute("aria-readonly");

  rerender(board(false));

  expect(grid).toHaveAttribute("aria-readonly", "true");
});
