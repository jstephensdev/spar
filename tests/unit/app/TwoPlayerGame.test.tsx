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
