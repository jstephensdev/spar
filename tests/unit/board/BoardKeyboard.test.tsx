import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DEFAULT_POSITION, type Color } from "chess.js";
import { expect, test } from "vitest";
import { Board } from "../../../src/board/Board";

// A button on each side, to see where Tab goes.
function setup(orientation: Color = "w") {
  render(
    <>
      <button>before</button>
      <Board
        position={DEFAULT_POSITION}
        orientation={orientation}
        legalMoves={[]}
        inputEnabled
        onMove={() => {}}
      />
      <button>after</button>
    </>,
  );
  return userEvent.setup();
}

const focused = () => (document.activeElement as HTMLElement).dataset.square;
const button = (name: string) => screen.getByRole("button", { name });
const square = (name: string) => screen.getByRole("gridcell", { name });

test("A11Y-02: the board is one tab stop, entered at the bottom left square", async () => {
  const user = setup();

  await user.tab();
  await user.tab();
  expect(focused()).toBe("a1");

  await user.tab();
  expect(button("after")).toHaveFocus();
});

test("A11Y-02: arrow keys move between squares", async () => {
  const user = setup();
  await user.tab();
  await user.tab();

  await user.keyboard("{ArrowUp}");
  expect(focused()).toBe("a2");
  await user.keyboard("{ArrowRight}");
  expect(focused()).toBe("b2");
  await user.keyboard("{ArrowDown}");
  expect(focused()).toBe("b1");
  await user.keyboard("{ArrowLeft}");
  expect(focused()).toBe("a1");
});

test("A11Y-02: arrow keys stop at the edges of the board", async () => {
  const user = setup();
  await user.tab();
  await user.tab();

  await user.keyboard("{ArrowLeft}{ArrowDown}");
  expect(focused()).toBe("a1");
  await user.keyboard("{ArrowUp>9/}{ArrowRight>9/}");
  expect(focused()).toBe("h8");
});

test("A11Y-02: playing Black, arrow keys still follow the screen", async () => {
  const user = setup("b");
  await user.tab();
  await user.tab();
  expect(focused()).toBe("h8");

  await user.keyboard("{ArrowUp}{ArrowRight}");
  expect(focused()).toBe("g7");
});

test("A11Y-02: tabbing back returns to the square you left", async () => {
  const user = setup();
  await user.tab();
  await user.tab();
  await user.keyboard("{ArrowUp}");

  await user.tab();
  await user.tab({ shift: true });
  expect(focused()).toBe("a2");
});

test("A11Y-02: after a click, arrow keys carry on from that square", async () => {
  const user = setup();

  await user.click(square("e4, empty"));
  await user.keyboard("{ArrowUp}");
  expect(focused()).toBe("e5");
});

test("A11Y-02: arrow keys don't scroll the page, and browser shortcuts still work", () => {
  setup();
  const a1 = square("a1, white rook");

  // fireEvent returns false when the key's default action was prevented.
  expect(fireEvent.keyDown(a1, { key: "ArrowUp" })).toBe(false);
  expect(fireEvent.keyDown(a1, { key: "ArrowLeft", altKey: true })).toBe(true);
});
