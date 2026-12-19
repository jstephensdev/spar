import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { Board } from "../../../src/board/Board";
import blackKing from "../../../src/board/pieces/black-king.svg";
import whiteKnight from "../../../src/board/pieces/white-knight.svg";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS_TOP_DOWN = [8, 7, 6, 5, 4, 3, 2, 1];
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
// White: king e1, knight e4. Black: king e8.
const KNIGHT_ON_E4 = "4k3/8/8/8/4N3/8/8/4K3 w - - 0 1";

function renderRows(orientation: "w" | "b" = "w", position = START) {
  render(
    <Board
      position={position}
      orientation={orientation}
      legalMoves={[]}
      inputEnabled
      onMove={() => {}}
    />,
  );
  const board = screen.getByRole("grid", { name: "Chess board" });
  return within(board)
    .getAllByRole("row")
    .map((row) => within(row).getAllByRole("gridcell"));
}

test("BOARD-01: the board is an 8×8 grid, from a8 at the top left to h1", () => {
  const squares = renderRows().map((row) => row.map((cell) => cell.dataset.square));

  expect(squares).toEqual(RANKS_TOP_DOWN.map((rank) => FILES.map((file) => `${file}${rank}`)));
});

test("BOARD-01: light and dark squares alternate, with h1 light", () => {
  const shades = renderRows().map((row) => row.map((cell) => cell.dataset.shade));

  const startingLight = Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? "light" : "dark"));
  const startingDark = Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? "dark" : "light"));
  expect(shades).toEqual(
    Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? startingLight : startingDark)),
  );
  expect(shades[7]?.[7]).toBe("light");
});

test("BOARD-01: no coordinates are shown", () => {
  renderRows();

  expect(screen.getByRole("grid", { name: "Chess board" }).textContent).toBe("");
});

const names = (row: HTMLElement[] | undefined) => row?.map((cell) => cell.ariaLabel);

test("BOARD-02: playing White, White's pieces start at the bottom", () => {
  const rows = renderRows("w");

  expect(names(rows[7])).toEqual([
    "a1, white rook",
    "b1, white knight",
    "c1, white bishop",
    "d1, white queen",
    "e1, white king",
    "f1, white bishop",
    "g1, white knight",
    "h1, white rook",
  ]);
});

test("BOARD-02: playing Black, the board is flipped", () => {
  const rows = renderRows("b");

  expect(rows.map((row) => row.map((cell) => cell.dataset.square))).toEqual(
    [...RANKS_TOP_DOWN].reverse().map((rank) => [...FILES].reverse().map((f) => `${f}${rank}`)),
  );
  expect(names(rows[7])?.[3]).toBe("e8, black king");
  // A square keeps its color whichever way the board faces.
  expect(screen.getByRole("gridcell", { name: "h1, white rook" }).dataset.shade).toBe("light");
});

test("A11Y-08: each square is named by its coordinate and contents", () => {
  renderRows("w", KNIGHT_ON_E4);

  expect(screen.getByRole("gridcell", { name: "e4, white knight" })).toBeInTheDocument();
  expect(screen.getByRole("gridcell", { name: "d5, empty" })).toBeInTheDocument();
});

test("BOARD-02, A11Y-08: each piece is drawn on its square, and named only once", () => {
  renderRows("w", KNIGHT_ON_E4);

  const pieceOn = (name: string) => screen.getByRole("gridcell", { name }).querySelector("img");
  expect(pieceOn("e4, white knight")).toHaveAttribute("src", whiteKnight);
  expect(pieceOn("e8, black king")).toHaveAttribute("src", blackKing);
  expect(pieceOn("d5, empty")).toBeNull();
  // The square carries the name, so the drawing is hidden from screen readers.
  expect(pieceOn("e4, white knight")).toHaveAttribute("alt", "");
});
