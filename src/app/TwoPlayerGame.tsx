import { Chess, DEFAULT_POSITION } from "chess.js";
import { useState } from "react";
import { Board, type BoardMove } from "../board/Board";
import { MoveInput } from "../board/MoveInput";
import { describeMove } from "../game/describeMove";

/** A stand-in until the bot exists: one person moves both sides. */
export function TwoPlayerGame() {
  const [position, setPosition] = useState(DEFAULT_POSITION);
  const [lastMove, setLastMove] = useState<BoardMove>();
  const [announcement, setAnnouncement] = useState("");
  const chess = new Chess(position);
  const legalMoves = chess.moves({ verbose: true });

  function play(move: BoardMove) {
    const made = chess.move(move);
    // Here White stands in for you, and Black for the bot.
    setAnnouncement(describeMove(made, chess, "w"));
    setPosition(chess.fen());
    setLastMove(move);
  }

  return (
    <>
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
      <MoveInput legalMoves={legalMoves} inputEnabled={!chess.isGameOver()} onMove={play} />
      {/* A polite live region. It must be on the page before its text changes. */}
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </>
  );
}
