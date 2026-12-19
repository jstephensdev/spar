import { Chess } from "chess.js";
import { expect, test } from "vitest";
import { parseMove } from "../../../src/game/parseMove";

const CASTLING = "4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1";
const PROMOTION = "7k/4P3/8/8/8/8/P7/4K3 w - - 0 1";
const TWO_KNIGHTS = "4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1";
// Both the b3 pawn and the e2 bishop can take on c4.
const PAWN_OR_BISHOP = "4k3/8/8/8/2p5/1P6/4B3/4K3 w - - 0 1";

const read = (text: string, position?: string) =>
  parseMove(text, new Chess(position).moves({ verbose: true }));

test.each([
  ["e4", undefined, "e4"],
  [" Nf3 ", undefined, "Nf3"],
  ["nf3", undefined, "Nf3"],
  ["exd5", "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "exd5"],
  ["O-O", CASTLING, "O-O"],
  ["0-0", CASTLING, "O-O"],
  ["o-o-o", CASTLING, "O-O-O"],
  ["0-0-0", CASTLING, "O-O-O"],
  ["e8=Q", PROMOTION, "e8=Q+"],
  ["e8=n", PROMOTION, "e8=N"],
  ["Nbd2", TWO_KNIGHTS, "Nbd2"],
  ["Bxc4", PAWN_OR_BISHOP, "Bxc4"],
  ["bxc4", PAWN_OR_BISHOP, "bxc4"],
  // No b-pawn here, so the small b can only mean the bishop.
  ["bxc4", "4k3/8/8/8/2p5/8/4B3/4K3 w - - 0 1", "Bxc4"],
  ["bb5", "4k3/8/8/8/8/8/4B3/4K3 w - - 0 1", "Bb5+"],
])("A11Y-05: %j is understood", (text, position, san) => {
  expect(read(text, position)).toMatchObject({ move: { san } });
});

test.each([
  ["", undefined, "Type a move, such as e4 or Nf3."],
  ["Ke2", undefined, "“Ke2” isn't a legal move here."],
  ["hello", undefined, "“hello” isn't a legal move here."],
  ["Nd2", TWO_KNIGHTS, "More than one piece can move there. Type Nbd2 or Nfd2."],
  ["e8", PROMOTION, "Say what the pawn becomes: e8=Q, e8=R, e8=B or e8=N."],
])("A11Y-05: %j is explained, and no move is chosen", (text, position, error) => {
  expect(read(text, position)).toEqual({ error });
});
