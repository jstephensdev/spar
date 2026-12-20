import { useEffect, useState } from "react";
import type { GameRepository } from "../storage/gameRepository";
import "./prompts.css";

type UpdatePromptProps = {
  update?: () => void;
  repository: Promise<GameRepository>;
  /** A game is on the board and isn't over. */
  playing: boolean;
  /** Changes when a stored game might have. */
  revision: string;
};

/** Offers the new version, but not while a game is unfinished (PWA-03). */
export function UpdatePrompt({ update, repository, playing, revision }: UpdatePromptProps) {
  // Not known to be clear until it has been looked up.
  const [waiting, setWaiting] = useState(true);

  useEffect(() => {
    let gone = false;
    repository
      .then((games) => games.getInProgressGame())
      // Without storage there's no saved game to protect.
      .catch(() => undefined)
      .then((game) => {
        if (!gone) setWaiting(game !== undefined);
      });
    return () => {
      gone = true;
    };
  }, [repository, revision]);

  return (
    // On the page from the start, so that the message is noticed when it comes.
    <div aria-live="polite">
      {update && !playing && !waiting && (
        <p className="prompt">
          New version available
          <button type="button" onClick={update}>
            Reload
          </button>
        </p>
      )}
    </div>
  );
}
