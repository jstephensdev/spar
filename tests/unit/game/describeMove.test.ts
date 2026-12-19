import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { describeMove } from "../../../src/game/describeMove";

// Plays one move from a position and describes it to a player who is White.
function announce(move: string, position?: string) {
  const chess = new Chess(position);
  return describeMove(chess.move(move), chess, "w");
}

test.each([
  ["a pawn move", "e4", undefined, "You played pawn to e4."],
  ["a piece move", "Nf3", undefined, "You played knight to f3."],
  [
    "the bot's move with check",
    "Nf3+",
    "8/8/8/4k1n1/8/8/P7/6K1 b - - 0 1",
    "Bot played knight to f3, check.",
  ],
  ["a capture", "exd5", "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "You played pawn takes pawn on d5."],
  [
    "en passant",
    "exd6",
    "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1",
    "You played pawn takes pawn on d6, en passant.",
  ],
  ["kingside castling", "O-O", "4k3/8/8/8/8/8/8/4K2R w K - 0 1", "You castled kingside."],
  ["queenside castling", "O-O-O", "4k3/8/8/8/8/8/8/R3K3 w Q - 0 1", "You castled queenside."],
  [
    "promotion",
    "e8=N",
    "7k/4P3/8/8/8/8/P7/4K3 w - - 0 1",
    "You played pawn to e8, promoted to knight.",
  ],
  [
    "one of two knights that could go there",
    "Nbd2",
    "4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1",
    "You played knight from b1 to d2.",
  ],
])("A11Y-09: %s is spoken in words", (_, move, position, expected) => {
  expect(announce(move, position)).toBe(expected);
});

test.each([
  [
    "your win by checkmate",
    "Ra8#",
    "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
    "You played rook to a8, checkmate. You win.",
  ],
  [
    "the bot's win by checkmate",
    "Qh4#",
    "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
    "Bot played queen to h4, checkmate. Bot wins.",
  ],
  [
    "a stalemate",
    "Qg6",
    "7k/8/8/8/6Q1/8/8/K7 w - - 0 1",
    "You played queen to g6. Draw by stalemate.",
  ],
  [
    "another draw",
    "Kxd2",
    "4k3/8/8/8/8/8/3q4/4K3 w - - 0 1",
    "You played king takes queen on d2. Draw: not enough pieces to checkmate.",
  ],
])("A11Y-10: %s is announced", (_, move, position, expected) => {
  expect(announce(move, position)).toBe(expected);
});

test("A11Y-09: playing Black, your moves are 'You' and White's are the bot's", () => {
  const chess = new Chess();

  expect(describeMove(chess.move("e4"), chess, "b")).toBe("Bot played pawn to e4.");
  expect(describeMove(chess.move("e5"), chess, "b")).toBe("You played pawn to e5.");
});
