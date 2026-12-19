import { Chess, DEFAULT_POSITION } from "chess.js";
import { useState } from "react";
import { Board, type BoardMove } from "../board/Board";

/** A stand-in until the bot exists: one person moves both sides. */
export function TwoPlayerGame() {
  const [position, setPosition] = useState(DEFAULT_POSITION);
  const chess = new Chess(position);
  // Promotion needs the picker (BOARD-10), so those moves are left out until then.
  const legalMoves = chess.moves({ verbose: true }).filter((move) => !move.promotion);

  function play(move: BoardMove) {
    chess.move(move);
    setPosition(chess.fen());
  }

  return (
    <Board
      position={position}
      orientation="w"
      legalMoves={legalMoves}
      inputEnabled={!chess.isGameOver()}
      onMove={play}
    />
  );
}
