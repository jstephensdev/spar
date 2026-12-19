import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { TwoPlayerGame } from "../../../src/app/TwoPlayerGame";

const square = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });

test("BOARD-11: after checkmate, no piece can be selected", async () => {
  render(<TwoPlayerGame />);
  const user = userEvent.setup();

  // The quickest checkmate: 1. f3 e5 2. g4 Qh4#
  for (const name of ["f2", "f3", "e7", "e5", "g2", "g4", "d8", "h4"]) {
    await user.click(square(name));
  }
  await user.click(square("e2"));

  expect(screen.queryAllByRole("gridcell", { selected: true })).toHaveLength(0);
});

test("BOARD-04: moves are played on the board, White then Black", async () => {
  render(<TwoPlayerGame />);
  const user = userEvent.setup();

  await user.click(square("e2"));
  await user.click(square("e4"));
  expect(square("e2")).toHaveAccessibleName("e2, empty");
  expect(square("e4")).toHaveAccessibleName("e4, white pawn");

  await user.click(square("e7"));
  await user.click(square("e5"));
  expect(square("e5")).toHaveAccessibleName("e5, black pawn");
});

// Plays each pair of squares as one move.
async function play(...names: string[]) {
  render(<TwoPlayerGame />);
  const user = userEvent.setup();
  for (const name of names) await user.click(square(name));
  return user;
}

test("BOARD-07: castling moves the rook too", async () => {
  await play(
    ...["e2", "e4", "e7", "e5", "g1", "f3", "b8", "c6"],
    ...["f1", "c4", "g8", "f6", "e1", "g1"],
  );

  expect(square("g1")).toHaveAccessibleName("g1, white king");
  expect(square("f1")).toHaveAccessibleName("f1, white rook");
  expect(square("h1")).toHaveAccessibleName("h1, empty");
});

test("BOARD-07: en passant removes the pawn that was passed", async () => {
  await play("e2", "e4", "a7", "a6", "e4", "e5", "d7", "d5", "e5", "d6");

  expect(square("d6")).toHaveAccessibleName("d6, white pawn");
  expect(square("d5")).toHaveAccessibleName("d5, empty");
});

test("BOARD-07, BOARD-10: a pawn is promoted to the chosen piece", async () => {
  const user = await play(
    ...["a2", "a4", "b7", "b5", "a4", "b5", "a7", "a6", "b5", "a6"],
    ...["c8", "b7", "a6", "b7", "b8", "c6", "b7", "a8"],
  );

  await user.click(screen.getByRole("button", { name: "Knight" }));

  expect(square("a8")).toHaveAccessibleName("a8, white knight");
  expect(square("b7")).toHaveAccessibleName("b7, empty");
});

test("RULES-05: the board stops taking input when a position repeats a third time", async () => {
  // Both knights out and back, twice.
  const shuffle = ["g1", "f3", "g8", "f6", "f3", "g1", "f6", "g8"];
  const user = await play(...shuffle, ...shuffle);
  await user.click(square("e2"));

  expect(screen.getByRole("grid")).toHaveAttribute("aria-readonly", "true");
  expect(screen.queryAllByRole("gridcell", { selected: true })).toHaveLength(0);
  expect(screen.getByRole("status")).toHaveTextContent("The game is a draw.");
});

const squaresWith = (attribute: string) =>
  [...document.querySelectorAll<HTMLElement>(`[${attribute}]`)]
    .map((cell) => cell.dataset.square)
    .sort();

test("BOARD-08: the last move played is highlighted", async () => {
  await play("e2", "e4");
  expect(squaresWith("data-last-move")).toEqual(["e2", "e4"]);
});

test("BOARD-09: the king is highlighted while in check", async () => {
  // 1. e4 f6 2. Qh5+
  const user = await play("e2", "e4", "f7", "f6", "d1", "h5");
  expect(squaresWith("data-check")).toEqual(["e8"]);

  // 2... g6 blocks the check.
  await user.click(square("g7"));
  await user.click(square("g6"));
  expect(squaresWith("data-check")).toEqual([]);
});

test("A11Y-09, A11Y-10: each move is announced politely, with check", async () => {
  const user = await play("e2", "e4");
  const announcement = screen.getByRole("status");
  expect(announcement).toHaveTextContent("You played pawn to e4.");

  for (const name of ["f7", "f6"]) await user.click(square(name));
  expect(announcement).toHaveTextContent("Bot played pawn to f6.");

  for (const name of ["d1", "h5"]) await user.click(square(name));
  expect(announcement).toHaveTextContent("You played queen to h5, check.");
});

test("A11Y-05: both sides can move by typing", async () => {
  render(<TwoPlayerGame />);
  const user = userEvent.setup();
  const box = screen.getByRole("textbox", { name: "Move" });

  await user.type(box, "e4{Enter}e5{Enter}");

  expect(square("e4")).toHaveAccessibleName("e4, white pawn");
  expect(square("e5")).toHaveAccessibleName("e5, black pawn");
  expect(screen.getByRole("status")).toHaveTextContent("Bot played pawn to e5.");
});
