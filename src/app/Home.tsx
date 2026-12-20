import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { GameRecord } from "../storage/gameRecord";
import type { GameRepository } from "../storage/gameRepository";
import { InProgressDialog } from "./InProgressDialog";
import { ResignDialog } from "./ResignDialog";
import "./Home.css";

type HomeProps = {
  repository: Promise<GameRepository>;
  onNewGame: () => Promise<void>;
  onResume: (record: GameRecord) => void;
  onResign: (record: GameRecord) => Promise<void>;
};

export function Home({ repository, onNewGame, onResume, onResign }: HomeProps) {
  // The unfinished game: null if there's none, undefined while looking.
  const [current, setCurrent] = useState<GameRecord | null>();
  const [asking, setAsking] = useState<"resign" | "new-game">();
  const newGameButton = useRef<HTMLButtonElement>(null);
  const resignButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.title = "Spar";
    let gone = false;
    repository
      .then((games) => games.getInProgressGame())
      .catch((error: unknown) => console.warn("Storage failed", error))
      .then((record) => {
        if (!gone) setCurrent(record ?? null);
      });
    return () => {
      gone = true;
    };
  }, [repository]);

  // Nothing is offered until it's known whether a game is waiting (FLOW-10).
  if (current === undefined) return null;

  function close(focus: HTMLButtonElement | null) {
    // Close first: the button can't take focus while the dialog is open.
    flushSync(() => setAsking(undefined));
    focus?.focus();
  }

  async function resignFromHome(record: GameRecord) {
    await onResign(record);
    flushSync(() => {
      setAsking(undefined);
      setCurrent(null);
    });
    newGameButton.current?.focus();
  }

  return (
    <div className="home">
      {current && (
        <>
          <p>You have an unfinished game.</p>
          <button type="button" onClick={() => onResume(current)}>
            Resume
          </button>
          <button ref={resignButton} type="button" onClick={() => setAsking("resign")}>
            Resign
          </button>
        </>
      )}
      <button
        ref={newGameButton}
        type="button"
        onClick={() => (current ? setAsking("new-game") : void onNewGame())}
      >
        New game
      </button>
      {current && asking === "resign" && (
        <ResignDialog
          onKeep={() => close(resignButton.current)}
          onResign={() => void resignFromHome(current)}
        />
      )}
      {current && asking === "new-game" && (
        <InProgressDialog
          onResume={() => onResume(current)}
          onResign={() => void onResign(current).then(onNewGame)}
          onCancel={() => close(newGameButton.current)}
        />
      )}
    </div>
  );
}
