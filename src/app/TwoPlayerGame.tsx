import { Chess, DEFAULT_POSITION } from "chess.js";
import { useState } from "react";
import { Board, type BoardMove } from "../board/Board";

/** A stand-in until the bot exists: one person moves both sides. */
export function TwoPlayerGame() {
  const [position, setPosition] = useState(DEFAULT_POSITION);
  const [lastMove, setLastMove] = useState<BoardMove>();
  const chess = new Chess(position);
  const legalMoves = chess.moves({ verbose: true });

  function play(move: BoardMove) {
    chess.move(move);
    setPosition(chess.fen());
    setLastMove(move);
  }

  return (
    <Board
      position={position}
      orientation="w"
      legalMoves={legalMoves}
      inputEnabled={!chess.isGameOver()}
      lastMove={lastMove}
      checkSquare={
        chess.inCheck() ? chess.findPiece({ type: "k", color: chess.turn() })[0] : undefined
      }
      onMove={play}
    />
  );
}
