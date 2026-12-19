import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chess } from "chess.js";
import { expect, test, vi } from "vitest";
import { MoveInput } from "../../../src/board/MoveInput";

function setup({ inputEnabled = true, wide = true } = {}) {
  vi.stubGlobal("matchMedia", () => ({ matches: wide }));
  const onMove = vi.fn();
  render(
    <MoveInput
      legalMoves={new Chess().moves({ verbose: true })}
      inputEnabled={inputEnabled}
      onMove={onMove}
    />,
  );
  return { onMove, user: userEvent.setup() };
}

const box = () => screen.getByRole("textbox", { name: "Move" });

test("A11Y-05: typing a move and pressing Enter makes it", async () => {
  const { user, onMove } = setup();

  await user.type(box(), "nf3{Enter}");

  expect(onMove).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ from: "g1", to: "f3" }));
  expect(box()).toHaveValue("");
  expect(box()).toHaveFocus();
});

test("A11Y-05: a bad move is explained and kept, and nothing moves", async () => {
  const { user, onMove } = setup();

  await user.type(box(), "Ke2{Enter}");

  expect(screen.getByRole("alert")).toHaveTextContent("“Ke2” isn't a legal move here.");
  expect(box()).toHaveValue("Ke2");
  expect(box()).toHaveAttribute("aria-invalid", "true");
  expect(box()).toHaveAccessibleDescription("“Ke2” isn't a legal move here.");
  expect(onMove).not.toHaveBeenCalled();

  await user.type(box(), "{Backspace}");
  expect(screen.getByRole("alert")).toBeEmptyDOMElement();
});

test("BOARD-11: with input disabled, a typed move is refused", async () => {
  const { user, onMove } = setup({ inputEnabled: false });

  await user.type(box(), "e4{Enter}");

  expect(screen.getByRole("alert")).toHaveTextContent("You can't move right now.");
  expect(onMove).not.toHaveBeenCalled();
});

test.each([
  [false, "starts collapsed", false],
  [true, "starts open", true],
])("RESP-08: when the screen is wide is %s, the box %s", (wide, _, open) => {
  setup({ wide });

  expect(screen.getByText("Type a move").closest("details")?.open).toBe(open);
});
