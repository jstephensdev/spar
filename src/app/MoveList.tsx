import { useState } from "react";
import { latestMove, numberedMoves } from "../game/moveList";
import "./MoveList.css";

type MoveListProps = {
  moves: readonly string[];
  /** How many moves have been played in the position shown, in replay. */
  shown?: number;
  /** Called with the number of moves up to the chosen one. Without it, moves can't be chosen. */
  onSelect?: (shown: number) => void;
};

/** The moves so far (FLOW-14), which replay can jump between (REPLAY-05). */
export function MoveList({ moves, shown = moves.length, onSelect }: MoveListProps) {
  // Open on wide screens. Phones start with just the latest move.
  const [startsOpen] = useState(() => window.matchMedia("(min-width: 600px)").matches);

  // In replay, the move on the board rather than the last one (REPLAY-07).
  const latest = latestMove(moves.slice(0, shown));
  const none = onSelect ? "Start of the game" : "No moves yet";

  const choice = (index: number) => (
    <button
      type="button"
      // With its number, as the same move can be made twice.
      aria-label={latestMove(moves.slice(0, index + 1))}
      aria-current={index + 1 === shown ? "step" : undefined}
      onClick={() => onSelect!(index + 1)}
    >
      {moves[index]}
    </button>
  );

  return (
    <details className="move-list" open={startsOpen}>
      <summary>
        Moves <span className={latest ? "latest" : undefined}>{latest ?? none}</span>
      </summary>
      {/* Safari forgets that a list without bullets is a list, unless it's said. */}
      {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
      <ol role="list" aria-label="Moves">
        {numberedMoves(moves).map((row, number) => (
          <li key={row}>
            {onSelect ? (
              <>
                {number + 1}. {choice(number * 2)}{" "}
                {number * 2 + 1 < moves.length && choice(number * 2 + 1)}
              </>
            ) : (
              row
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}
