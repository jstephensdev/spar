import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation } from "react-router";
import { afterBreak, isSettling } from "../rating/glicko2";
import { difficultyOf } from "../rating/ratedGame";
import type { GameRecord } from "../storage/gameRecord";
import type { GameRepository } from "../storage/gameRepository";
import type { PlayerProfile } from "../storage/profile";
import { DIFFICULTIES } from "./difficulties";
import { InProgressDialog } from "./InProgressDialog";
import { InstallSuggestion } from "./InstallSuggestion";
import type { PwaState } from "./pwa";
import { ResignDialog } from "./ResignDialog";
import "./Home.css";

type HomeProps = {
  repository: Promise<GameRepository>;
  profile: PlayerProfile;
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
  profile,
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
  const [shownAt] = useState(Date.now);

  // Arriving from Welcome, focus goes to New game rather than being lost (A11Y-03).
  const welcomed = (useLocation().state as { welcomed?: boolean } | null)?.welcomed;
  const ready = current !== undefined;
  useEffect(() => {
    if (ready && welcomed) newGameButton.current?.focus();
  }, [ready, welcomed]);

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
      <p>{describeRating(profile, shownAt)}</p>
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
      <span className="difficulty">
        {`Difficulty: ${DIFFICULTIES[difficultyOf(profile, shownAt)].name}`}
      </span>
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

/** The rating as it stands today (RATING-05, RATING-06, RATING-09). */
function describeRating(profile: PlayerProfile, now: number) {
  const today = afterBreak(profile, now - (profile.lastPlayedAt ?? now));
  const settling = isSettling(today) ? " · still finding your level" : "";
  return `Rating: ${Math.round(today.rating)}${settling}`;
}
