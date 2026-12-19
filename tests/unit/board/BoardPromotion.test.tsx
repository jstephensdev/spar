import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chess } from "chess.js";
import { expect, test, vi } from "vitest";
import { Board } from "../../../src/board/Board";

// A pawn one step from the last rank.
const WHITE_PROMOTES = "7k/4P3/8/8/8/8/8/4K3 w - - 0 1";
const BLACK_PROMOTES = "4k3/8/8/8/8/8/4p3/7K b - - 0 1";

function setup(position = WHITE_PROMOTES) {
  const onMove = vi.fn();
  const board = (inputEnabled = true) => (
    <Board
      position={position}
      orientation="w"
      legalMoves={new Chess(position).moves({ verbose: true })}
      inputEnabled={inputEnabled}
      onMove={onMove}
    />
  );
  return { onMove, board, user: userEvent.setup(), ...render(board()) };
}

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });
const picker = () => screen.queryByRole("dialog", { name: "Promote pawn to" });
const button = (name: string) => screen.getByRole("button", { name });

test("BOARD-10: moving a pawn to the last rank offers four pieces, and Cancel", async () => {
  const { user, onMove } = setup();

  await user.click(square("e7"));
  await user.click(square("e8"));

  const buttons = within(picker()!).getAllByRole("button");
  expect(buttons.map((b) => b.textContent)).toEqual([
    "Queen",
    "Rook",
    "Bishop",
    "Knight",
    "Cancel",
  ]);
  expect(onMove).not.toHaveBeenCalled();
});

test.each([
  ["Queen", "q"],
  ["Rook", "r"],
  ["Bishop", "b"],
  ["Knight", "n"],
])("BOARD-10: choosing %s completes the move", async (name, promotion) => {
  const { user, onMove } = setup();
  await user.click(square("e7"));
  await user.click(square("e8"));

  await user.click(button(name));

  expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: "e7", to: "e8", promotion });
  expect(picker()).toBeNull();
  expect(square("e8")).toHaveFocus();
});

test("BOARD-10: Black is offered black pieces", async () => {
  const { user } = setup(BLACK_PROMOTES);

  await user.click(square("e2"));
  await user.click(square("e1"));

  expect(button("Queen").querySelector("img")?.getAttribute("src")).toContain("black-queen");
});

test.each(["button", "Escape", "outside"])(
  "BOARD-10: cancelling by %s makes no move",
  async (way) => {
    const { user, onMove } = setup();
    await user.click(square("e7"));
    await user.click(square("e8"));

    if (way === "button") await user.click(button("Cancel"));
    else if (way === "Escape") await user.keyboard("{Escape}");
    else await user.click(picker()!.parentElement!);

    expect(picker()).toBeNull();
    expect(onMove).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("gridcell", { selected: true })).toHaveLength(0);
    expect(square("e8")).toHaveFocus();
  },
);

test("A11Y-03: the picker works with the keyboard, in order", async () => {
  const { user, onMove } = setup();
  await user.tab(); // a1
  await user.keyboard("{ArrowRight>4/}{ArrowUp>6/}{Enter}{ArrowUp}{Enter}");

  expect(button("Queen")).toHaveFocus();
  // Tab stays inside the picker, wrapping at both ends.
  await user.tab({ shift: true });
  expect(button("Cancel")).toHaveFocus();
  await user.tab();
  expect(button("Queen")).toHaveFocus();
  await user.tab();
  await user.keyboard("{Enter}");

  expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: "e7", to: "e8", promotion: "r" });
});

test("BOARD-11: disabling input closes the picker", async () => {
  const { user, board, rerender } = setup();
  await user.click(square("e7"));
  await user.click(square("e8"));
  expect(picker()).not.toBeNull();

  rerender(board(false));

  expect(picker()).toBeNull();
});
