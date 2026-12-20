import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { DIFFICULTIES } from "../app/difficulties";
import { InProgressDialog } from "../app/InProgressDialog";
import { summarizeOutcome } from "../game/describeOutcome";
import { fromRecord, type GameRecord } from "../storage/gameRecord";
import type { GameRepository } from "../storage/gameRepository";
import "./PastGames.css";

type PastGamesProps = {
  repository: Promise<GameRepository>;
  onNewGame: () => Promise<void>;
  onResume: (record: GameRecord) => void;
  /** False if the loss couldn't be saved, so the game is still there. */
  onResign: (record: GameRecord) => Promise<boolean>;
  onLoadFailed: (error: unknown) => void;
  /** What has gone wrong with storage. */
  problem?: string;
};

type Loaded = { games: GameRecord[]; current?: GameRecord };

const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function PastGames({
  repository,
  onNewGame,
  onResume,
  onResign,
  onLoadFailed,
  problem,
}: PastGamesProps) {
  const [loaded, setLoaded] = useState<Loaded>();
  const [asking, setAsking] = useState(false);
  const newGameButton = useRef<HTMLButtonElement>(null);
  const loadFailed = useEffectEvent(onLoadFailed);

  useEffect(() => {
    document.title = "Past games · Spar";
    let gone = false;
    repository
      .then(async (games) => ({
        games: await games.listGames(),
        current: await games.getInProgressGame(),
      }))
      .then(
        (result) => {
          if (!gone) setLoaded(result);
        },
        (error: unknown) => loadFailed(error),
      );
    return () => {
      gone = true;
    };
  }, [repository]);

  function cancel() {
    // Close first: the button can't take focus while the dialog is open.
    flushSync(() => setAsking(false));
    newGameButton.current?.focus();
  }

  async function resignAndStartNew(record: GameRecord) {
    const resigned = await onResign(record);
    cancel();
    if (resigned) await onNewGame();
  }

  return (
    <div className="past-games">
      <h2>Past games</h2>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {loaded && loaded.games.length === 0 && (
        <>
          <p>No finished games yet.</p>
          <button
            ref={newGameButton}
            className="primary"
            type="button"
            onClick={() => (loaded.current ? setAsking(true) : void onNewGame())}
          >
            New game
          </button>
        </>
      )}
      {loaded && loaded.games.length > 0 && (
        // Safari forgets that a list without bullets is a list, unless it's said.
        // eslint-disable-next-line jsx-a11y/no-redundant-roles
        <ul role="list" aria-label="Past games">
          {loaded.games.map((record) => (
            <li key={record.id}>
              <Link to={`/games/${record.id}`}>{summary(record)}</Link>
            </li>
          ))}
        </ul>
      )}
      {asking && loaded?.current && (
        <InProgressDialog
          onResume={() => onResume(loaded.current!)}
          onResign={() => void resignAndStartNew(loaded.current!)}
          onCancel={cancel}
        />
      )}
    </div>
  );
}

function summary(record: GameRecord) {
  if (record.status !== "finished") return "";
  // Full moves: White's and Black's together.
  const moves = Math.ceil(fromRecord(record).game.moves.length / 2);
  return [
    summarizeOutcome(record.outcome, record.playerColor),
    date.format(record.endedAt),
    `as ${record.playerColor === "w" ? "White" : "Black"}`,
    `${moves} ${moves === 1 ? "move" : "moves"}`,
    DIFFICULTIES[record.mode].name,
    // Yours from before the game, and the bot's.
    `You ${Math.round(record.playerRatingBefore)}, bot ${Math.round(record.botRating)}`,
  ].join(" · ");
}
