import { useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import { stockfishBot, type BotPolicy } from "../engine/botPolicy";
import { ENGINE_URL, type EngineWorker } from "../engine/stockfish";
import { newClock } from "../game/clock";
import { newGame } from "../game/newGame";
import { resign } from "../game/playMove";
import { fromRecord, toRecord, type GameRecord } from "../storage/gameRecord";
import { openGameRepository } from "../storage/gameRepository";
import { Home } from "./Home";
import { Play } from "./Play";
import { createSessionHolder, newSession, resumeTurn, type Session } from "./session";

// A Worker has all of EngineWorker, but TypeScript types its events more narrowly.
const stockfish = () => stockfishBot(new Worker(ENGINE_URL) as EngineWorker);

type AppProps = {
  /** Makes the opponent. Tests pass a scripted one. */
  createBot?: () => BotPolicy;
  /** The browser's database. Tests pass their own. */
  factory?: IDBFactory;
};

export function App({ createBot = stockfish, factory }: AppProps) {
  const [repository] = useState(() => openGameRepository({ factory }));
  const [session] = useState(createSessionHolder);
  const navigate = useNavigate();
  const onPlay = useLocation().pathname === "/play";

  // Saves are started in the order they're asked for, and so are stored in it.
  const save = (record: GameRecord) =>
    repository.then((games) => games.saveGame(record)).catch(warn);

  function play(next: Session) {
    session.set(next);
    navigate("/play");
  }

  /** A new game, with the other color from the newest saved one (RULES-01). */
  async function startNewGame() {
    const [previous] = await repository.then((games) => games.listGames()).catch(warnEmpty);
    const game = newGame(previous && { playerColor: previous.playerColor, moves: [] });
    play(newSession({ game, clock: newClock() }));
  }

  async function resignStored(record: GameRecord) {
    session.set(undefined);
    const now = performance.now();
    await save(toRecord(resign(fromRecord(record), now), { ...record, savedAt: Date.now() }, now));
  }

  return (
    <main>
      <header>
        <h1>Spar</h1>
        {onPlay && <Link to="/">Home</Link>}
        {/* A new tab, so that reading it doesn't lose the game. */}
        <a href="/credits.html" target="_blank" rel="noopener">
          Credits and licenses <span className="visually-hidden">(opens in a new tab)</span>
        </a>
      </header>
      <Routes>
        <Route
          path="/"
          element={
            <Home
              repository={repository}
              onNewGame={startNewGame}
              onResume={(record) =>
                play({ id: record.id, startedAt: record.startedAt, turn: fromRecord(record) })
              }
              onResign={resignStored}
            />
          }
        />
        <Route
          path="/play"
          element={<PlayScreen createBot={createBot} session={session} save={save} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
  );
}

type PlayScreenProps = {
  createBot: () => BotPolicy;
  session: ReturnType<typeof createSessionHolder>;
  save: (record: GameRecord) => void;
};

/** Play with the game in hand, or Home if there isn't one (FLOW-09). */
function PlayScreen({ createBot, session, save }: PlayScreenProps) {
  const [start] = useState(() => {
    const held = session.get();
    if (!held) return undefined;
    const resumed = held.turn.game.moves.length > 0;
    return { ...held, turn: resumeTurn(held.turn, performance.now()), resumed };
  });

  if (!start) return <Navigate to="/" replace />;
  return <Play createBot={createBot} start={start} save={save} onLeave={session.set} />;
}

function warn(error: unknown) {
  console.warn("Storage failed", error);
}

function warnEmpty(error: unknown): GameRecord[] {
  warn(error);
  return [];
}
