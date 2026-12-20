import { useEffect, useEffectEvent, useState } from "react";
import { Link, useParams } from "react-router";
import robot from "../app/robot.svg";
import { MoveList } from "../app/MoveList";
import { PlayerClock } from "../app/PlayerClock";
import { Board } from "../board/Board";
import { describeMove } from "../game/describeMove";
import { describeOutcome } from "../game/describeOutcome";
import { replay } from "../game/rules";
import type { Game } from "../game/newGame";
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
  const [playing, setPlaying] = useState(false);
  const chess = replay(game.moves.slice(0, at));

  function show(next: number) {
    setAt(next);
    const move = history[next - 1];
    setAnnouncement(
      move
        ? describeMove(move, replay(game.moves.slice(0, next)), game.playerColor)
        : "Start of the game.",
    );
  }

  /** A step taken by hand, which stops the autoplay. */
  function goTo(next: number) {
    setPlaying(false);
    if (next >= 0 && next <= end && next !== at) show(next);
  }

  function togglePlay() {
    if (playing) return setPlaying(false);
    if (at === end) show(0);
    setPlaying(true);
  }

  // A move a second, until the end (REPLAY-12).
  const advance = useEffectEvent(() => {
    show(at + 1);
    if (at + 1 === end) setPlaying(false);
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(advance, 1000);
    return () => clearTimeout(timer);
  }, [playing, at]);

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
          lastMove={history[at - 1]}
          checkSquare={
            chess.inCheck() ? chess.findPiece({ type: "k", color: chess.turn() })[0] : undefined
          }
          onMove={() => {}}
        />
      </div>
      <div className="panel">
        <PlayerClock clock={{ leftMs: timeLeftAt(record, game, at, end), moved: false }} silent />
        <MoveList moves={history.map((move) => move.san)} shown={at} onSelect={goTo} />
        <div className="steps">
          {button("Start", 0)}
          {button("Previous move", at - 1)}
          <button type="button" onClick={togglePlay} disabled={end === 0}>
            {playing ? "Pause" : "Play"}
          </button>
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

/** The player's time as recorded by this point in the game (REPLAY-06). */
function timeLeftAt(record: Finished, game: Game, at: number, end: number) {
  if (at === end && record.outcome.reason === "timeout") return 0;
  const recorded = game.moves
    .slice(0, at)
    .flatMap((move) => (typeof move !== "string" && move.leftMs !== undefined ? move.leftMs : []));
  return recorded.at(-1) ?? record.timeControl.initialMs;
}
