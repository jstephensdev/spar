import { render } from "@testing-library/react";
import { DEFAULT_POSITION, type Square } from "chess.js";
import { expect, test } from "vitest";
import { Board, type BoardMove } from "../../../src/board/Board";

function setup(highlights: { lastMove?: BoardMove; checkSquare?: Square }) {
  const board = (props: typeof highlights) => (
    <Board
      position={DEFAULT_POSITION}
      orientation="w"
      legalMoves={[]}
      inputEnabled
      onMove={() => {}}
      {...props}
    />
  );
  const view = render(board(highlights));
  return { board, ...view };
}

const squaresWith = (attribute: string) =>
  [...document.querySelectorAll<HTMLElement>(`[${attribute}]`)]
    .map((cell) => cell.dataset.square)
    .sort();

test("BOARD-08: the start and end of the last move are highlighted", () => {
  const { board, rerender } = setup({ lastMove: { from: "e2", to: "e4" } });
  expect(squaresWith("data-last-move")).toEqual(["e2", "e4"]);

  rerender(board({ lastMove: { from: "e7", to: "e5" } }));
  expect(squaresWith("data-last-move")).toEqual(["e5", "e7"]);

  rerender(board({}));
  expect(squaresWith("data-last-move")).toEqual([]);
});

test("BOARD-09: a king in check is highlighted", () => {
  const { board, rerender } = setup({ checkSquare: "e1" });
  expect(squaresWith("data-check")).toEqual(["e1"]);

  rerender(board({}));
  expect(squaresWith("data-check")).toEqual([]);
});
