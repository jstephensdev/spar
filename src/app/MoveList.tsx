import { useState } from "react";
import { latestMove, numberedMoves } from "../game/moveList";
import "./MoveList.css";

/** The moves so far (FLOW-14). Choosing one does nothing until there's replay. */
export function MoveList({ moves }: { moves: readonly string[] }) {
  // Open on wide screens. Phones start with just the latest move.
  const [startsOpen] = useState(() => window.matchMedia("(min-width: 600px)").matches);

  const latest = latestMove(moves);

  return (
    <details className="move-list" open={startsOpen}>
      <summary>
        Moves <span className={latest ? "latest" : undefined}>{latest ?? "No moves yet"}</span>
      </summary>
      {/* Safari forgets that a list without bullets is a list, unless it's said. */}
      {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
      <ol role="list" aria-label="Moves">
        {numberedMoves(moves).map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ol>
    </details>
  );
}
