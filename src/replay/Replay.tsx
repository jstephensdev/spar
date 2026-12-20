import { useEffect, useEffectEvent, useState } from "react";
import { Link, useParams } from "react-router";
import robot from "../app/robot.svg";
import { MoveList } from "../app/MoveList";
import { Board } from "../board/Board";
import { describeMove } from "../game/describeMove";
import { describeOutcome } from "../game/describeOutcome";
import { replay } from "../game/rules";
import { fromRecord, type GameRecord } from "../storage/gameRecord";
import type { GameRepository } from "../storage/gameRepository";
import "../app/Play.css";
import "./Replay.css";

type ReplayProps = {
  repository: Promise<GameRepository>;
  onLoadFailed: (error: unknown) => void;
  /** What has gone wrong with storage. */
  problem?: string;
};

type Finished = Extract<GameRecord, { status: "finished" }>;

/** A past game, a move at a time. */
export function Replay({ repository, onLoadFailed, problem }: ReplayProps) {
  const { id = "" } = useParams();
  // The game: null if it isn't there, undefined while looking.
  const [record, setRecord] = useState<Finished | null>();
  const loadFailed = useEffectEvent(onLoadFailed);

  useEffect(() => {
    document.title = "Replay · Spar";
    let gone = false;
    repository
      .then((games) => games.getGame(id))
      .then(
        (found) => {
          if (!gone) setRecord(found?.status === "finished" ? found : null);
        },
        (error: unknown) => loadFailed(error),
      );
    return () => {
      gone = true;
    };
  }, [repository, id]);

  return (
    <div className="replay">
      {/* Out of sight, so that the board has the room. */}
      <h2 className="visually-hidden">Replay</h2>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {record === null && (
        <p>
          That game isn&apos;t here. <Link to="/games">Past games</Link>
        </p>
      )}
      {record && <Steps key={record.id} record={record} />}
    </div>
  );
}

// Where each key goes, from a position in a game of this many moves.
const KEYS: Record<string, (at: number, end: number) => number> = {
  ArrowLeft: (at) => at - 1,
  ArrowRight: (at) => at + 1,
  Home: () => 0,
  End: (_, end) => end,
};

function Steps({ record }: { record: Finished }) {
  const [{ game }] = useState(() => fromRecord(record));
  const [history] = useState(() => replay(game.moves).history({ verbose: true }));
  // How many moves have been played in the position shown.
  const [at, setAt] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const end = history.length;
  const chess = replay(game.moves.slice(0, at));

  function goTo(next: number) {
    if (next < 0 || next > end || next === at) return;
    setAt(next);
    const move = history[next - 1];
    setAnnouncement(
      move
        ? describeMove(move, replay(game.moves.slice(0, next)), game.playerColor)
        : "Start of the game.",
    );
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    const step = KEYS[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // The board and text boxes use these keys themselves.
    if ((event.target as Element).closest('[role="grid"], input, textarea, select')) return;
    event.preventDefault(); // Home and End would otherwise scroll the page.
    goTo(step(at, end));
  });
  useEffect(() => {
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  const button = (label: string, next: number) => (
    <button
      type="button"
      // Not `disabled`, which would drop focus at either end of the game.
      aria-disabled={next < 0 || next > end || next === at || undefined}
      onClick={() => goTo(next)}
    >
      {label}
    </button>
  );

  return (
    <div className="play">
      <div className="opponent">
        <img src={robot} alt="" />
        Bot
      </div>
      <div className="play-board">
        <Board
          position={chess.fen()}
          orientation={game.playerColor}
          legalMoves={[]}
          inputEnabled={false}
          checkSquare={
            chess.inCheck() ? chess.findPiece({ type: "k", color: chess.turn() })[0] : undefined
          }
          onMove={() => {}}
        />
      </div>
      <div className="panel">
        <MoveList moves={history.map((move) => move.san)} />
        <div className="steps">
          {button("Start", 0)}
          {button("Previous move", at - 1)}
          {button("Next move", at + 1)}
          {button("End", end)}
        </div>
        <p className="result">{describeOutcome(record.outcome, record.playerColor)}</p>
        <p role="status" className="visually-hidden">
          {announcement}
        </p>
      </div>
    </div>
  );
}
