import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import type { GameRecord } from "../storage/gameRecord";
import type { GameRepository } from "../storage/gameRepository";
import { InProgressDialog } from "./InProgressDialog";
import { InstallSuggestion } from "./InstallSuggestion";
import type { PwaState } from "./pwa";
import { ResignDialog } from "./ResignDialog";
import "./Home.css";

type HomeProps = {
  repository: Promise<GameRepository>;
  onNewGame: () => Promise<void>;
  onResume: (record: GameRecord) => void;
  /** False if the loss couldn't be saved, so the game is still there. */
  onResign: (record: GameRecord) => Promise<boolean>;
  onLoadFailed: (error: unknown) => void;
  /** What has gone wrong with storage. */
  problem?: string;
  /** How Spar can be installed, if it isn't yet. */
  install?: PwaState["install"];
};

export function Home({
  repository,
  onNewGame,
  onResume,
  onResign,
  onLoadFailed,
  problem,
  install,
}: HomeProps) {
  // The unfinished game: null if there's none, undefined while looking.
  const [current, setCurrent] = useState<GameRecord | null>();
  const [asking, setAsking] = useState<"resign" | "new-game">();
  const newGameButton = useRef<HTMLButtonElement>(null);
  const resignButton = useRef<HTMLButtonElement>(null);

  const loadFailed = useEffectEvent(onLoadFailed);

  useEffect(() => {
    document.title = "Spar";
    let gone = false;
    repository
      .then((games) => games.getInProgressGame())
      .catch((error: unknown) => {
        loadFailed(error);
        return undefined;
      })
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
    if (!(await onResign(record))) return close(resignButton.current);
    flushSync(() => {
      setAsking(undefined);
      setCurrent(null);
    });
    newGameButton.current?.focus();
  }

  async function resignAndStartNew(record: GameRecord) {
    if (!(await onResign(record))) return close(newGameButton.current);
    // The old game is over, whether or not the new one is then started.
    flushSync(() => {
      setAsking(undefined);
      setCurrent(null);
    });
    newGameButton.current?.focus();
    await onNewGame();
  }

  return (
    <div className="home">
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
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
      <Link to="/games">Past games</Link>
      <Link to="/settings">Settings</Link>
      {install && (
        <InstallSuggestion install={install} onDismiss={() => newGameButton.current?.focus()} />
      )}
      {current && asking === "resign" && (
        <ResignDialog
          onKeep={() => close(resignButton.current)}
          onResign={() => void resignFromHome(current)}
        />
      )}
      {current && asking === "new-game" && (
        <InProgressDialog
          onResume={() => onResume(current)}
          onResign={() => void resignAndStartNew(current)}
          onCancel={() => close(newGameButton.current)}
        />
      )}
    </div>
  );
}
