import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import type { BotPolicy } from "../engine/botPolicy";
import { ENGINE_URL, type EngineWorker } from "../engine/stockfish";
import { weakenedBot } from "../engine/weakenedBot";
import { newClock } from "../game/clock";
import { newGame } from "../game/newGame";
import { resign } from "../game/playMove";
import { isSettling, newRating } from "../rating/glicko2";
import { profileAfter, setupGame, type GameSetup, type RatingChange } from "../rating/ratedGame";
import type { Backup } from "../storage/backup";
import { fromRecord, setupOf, toRecord, type GameRecord } from "../storage/gameRecord";
import { openGameRepository, type GameRepository, type Migration } from "../storage/gameRepository";
import { MAX_FINISHED } from "../storage/importPlan";
import type { Mode, PlayerProfile } from "../storage/profile";
import { PastGames } from "../replay/PastGames";
import { Replay } from "../replay/Replay";
import { downloadBackup } from "./backupFiles";
import { Home } from "./Home";
import { LimitDialog } from "./LimitDialog";
import { Play } from "./Play";
import type { Pwa, PwaState } from "./pwa";
import { DIFFICULTY_NOT_SAVED, LOAD_FAILED, RATING_NOT_SAVED, saveProblem } from "./saving";
import { createSessionHolder, newSession, resumeTurn, type Session } from "./session";
import { Settings } from "./Settings";
import { UpdatePrompt } from "./UpdatePrompt";
import { Welcome } from "./Welcome";

// A Worker has all of EngineWorker, but TypeScript types its events more narrowly.
const stockfish = () => weakenedBot(new Worker(ENGINE_URL) as EngineWorker);

type AppProps = {
  /** Makes the opponent. Tests pass a scripted one. */
  createBot?: () => BotPolicy;
  /** The browser's database. Tests pass their own. */
  factory?: IDBFactory;
  /** The database's layout. Tests add a version, to try an upgrade. */
  migrations?: readonly Migration[];
  /** New versions and installing. There's none in most tests. */
  pwa?: Pwa;
};

const NOTHING: PwaState = {};
const noPwa: Pwa = { subscribe: () => () => {}, snapshot: () => NOTHING };

export function App({ createBot = stockfish, factory, migrations, pwa = noPwa }: AppProps) {
  const { update, install } = useSyncExternalStore(pwa.subscribe, pwa.snapshot);
  // Whether the game on the board is over, or was dropped by the bot.
  const [over, setOver] = useState(false);
  // Counts the changes to stored games.
  const [changes, setChanges] = useState(0);
  // Another tab is holding up an upgrade (STORE-10).
  const [blocked, setBlocked] = useState(false);
  // What has gone wrong with storage, until a save succeeds (STORE-11).
  const [problem, setProblem] = useState<string>();
  const askedToPersist = useRef(false);
  // A new game waiting to hear whether the oldest may be removed (STORE-13).
  const [limit, setLimit] = useState<{ games: GameRecord[]; answer: (go: boolean) => void }>();
  const [repository] = useState(() => {
    const opening = openGameRepository({ factory, migrations, onBlocked: () => setBlocked(true) });
    // Each use of it reports its own failure.
    opening.then(
      () => setBlocked(false),
      () => setBlocked(false),
    );
    return opening;
  });
  const [session] = useState(createSessionHolder);
  // The player's rating: null if there's none yet, undefined while looking.
  const [profile, setProfile] = useState<PlayerProfile | null>();
  // The same rating, for use between renders.
  const profileRef = useRef<PlayerProfile>(undefined);
  // Cleared if the rating can't be loaded, so that it isn't written over.
  const keepProfile = useRef(true);

  function updateProfile(next: PlayerProfile) {
    profileRef.current = next;
    setProfile(next);
  }
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const atHome = pathname === "/";

  // Saves are started in the order they're asked for, and so are stored in it.
  const save = (record: GameRecord) =>
    repository
      .then((games) => store(games, record))
      .then(
        (change) => {
          setProblem(undefined);
          setChanges((count) => count + 1);
          askToPersist();
          return { change };
        },
        (error: unknown) => {
          warn(error);
          setProblem(saveProblem(error));
          return undefined;
        },
      );

  /** A finished game counts toward the rating as it's saved (RATING-03). */
  async function store(
    games: GameRepository,
    record: GameRecord,
  ): Promise<RatingChange | undefined> {
    const current = profileRef.current;
    if (record.status !== "finished" || !current) {
      await games.saveGame(record);
      return undefined;
    }
    const next = profileAfter(record, current);
    const counted = { ...record, playerRatingAfter: next.rating };
    if (keepProfile.current) await games.finishGame(counted, next);
    else await games.saveGame(counted);
    updateProfile(next);
    const before = record.playerRatingBefore;
    return { before, after: next.rating, settling: isSettling(next) };
  }

  /** Keeps the difficulty picked in Settings. Games in progress keep theirs (FLOW-12). */
  async function chooseDifficulty(mode: Mode) {
    updateProfile({ ...profileRef.current!, mode });
    if (!keepProfile.current) return;
    try {
      const games = await repository;
      // Read again, so as not to undo a game counted in another tab.
      const latest = (await games.getProfile()) ?? profileRef.current!;
      await games.saveProfile({ ...latest, mode });
      setProblem(undefined);
    } catch (error) {
      warn(error);
      setProblem(DIFFICULTY_NOT_SAVED);
    }
  }

  /** A backup's rating and difficulty replace the ones here (STORE-17). */
  async function restore({ games, profile: restored }: Backup) {
    // A rating that couldn't be loaded isn't written over (STORE-11).
    const replacement = keepProfile.current ? restored : undefined;
    const counts = await (await repository).importGames(games, replacement);
    updateProfile(restored);
    return counts;
  }

  /** The bot for another game, from the rating as it is now. */
  const newSetup = () =>
    setupGame(profileRef.current!, Date.now(), Math.floor(Math.random() * 2 ** 32));

  const discard = (id: string) =>
    repository
      .then((games) => games.deleteGame(id))
      .then(() => setChanges((count) => count + 1))
      .catch(warn);

  /** Asks the browser not to clear the games when it's short of space (STORE-08). */
  function askToPersist() {
    if (askedToPersist.current) return;
    askedToPersist.current = true;
    // Not there on a page served without HTTPS.
    navigator.storage?.persist?.().catch(warn);
  }

  function loadFailed(error: unknown) {
    warn(error);
    setProblem(LOAD_FAILED);
  }

  const profileUnreadable = useEffectEvent((error: unknown) => {
    keepProfile.current = false;
    loadFailed(error);
    setProfile(null);
  });
  useEffect(() => {
    repository
      .then((games) => games.getProfile())
      .then((found) => (found ? updateProfile(found) : setProfile(null)), profileUnreadable);
  }, [repository]);

  /** Starts a rating at the level picked on Welcome (RATING-01, RATING-02). */
  async function pickLevel(rating: number) {
    const picked = { ...newRating(rating), gamesPlayed: 0 };
    if (keepProfile.current) {
      try {
        await (await repository).saveProfile(picked);
      } catch (error) {
        // It still counts for this visit (STORE-11).
        warn(error);
        setProblem(RATING_NOT_SAVED);
      }
    }
    updateProfile(picked);
  }

  function play(next: Session) {
    session.set(next);
    navigate("/play");
  }

  /** Whether to start another game, asking first if it will cost an old one. */
  async function confirmNewGame() {
    // Another tab may have played since this one last looked.
    const found = await repository.then((games) => games.getProfile()).catch(warnNothing);
    if (found && keepProfile.current) updateProfile(found);
    const games = await repository.then((games) => games.listGames()).catch(warnEmpty);
    if (games.length < MAX_FINISHED) return true;
    const opener = document.activeElement as HTMLElement | null;
    return new Promise<boolean>((resolve) => {
      const answer = (go: boolean) => {
        // Close first: the button can't take focus while the dialog is open.
        flushSync(() => setLimit(undefined));
        if (!go) opener?.focus();
        resolve(go);
      };
      setLimit({ games, answer });
    });
  }

  /** A new game, with the other color from the newest saved one (RULES-01). */
  async function startNewGame() {
    if (!(await confirmNewGame())) return;
    const [previous] = await repository.then((games) => games.listGames()).catch(warnEmpty);
    const game = newGame(previous && { playerColor: previous.playerColor, moves: [] });
    play(newSession({ game, clock: newClock() }, newSetup()));
  }

  async function resignStored(record: GameRecord) {
    const now = performance.now();
    const resigned = toRecord(
      resign(fromRecord(record), now),
      { ...record, savedAt: Date.now() },
      now,
    );
    const saved = await save(resigned);
    if (saved) session.set(undefined);
    return saved !== undefined;
  }

  const resume = (record: GameRecord) =>
    play({
      id: record.id,
      startedAt: record.startedAt,
      setup: setupOf(record),
      turn: fromRecord(record),
    });

  return (
    <main>
      <header>
        {/* Welcome and Home have no link, as it would only send you back (FLOW-15). */}
        <h1>{atHome || pathname === "/welcome" ? "Spar" : <Link to="/">Spar</Link>}</h1>
        {/* A new tab, so that reading it doesn't lose the game. */}
        <a href="/credits.html" target="_blank" rel="noopener">
          Credits and licenses <span className="visually-hidden">(opens in a new tab)</span>
        </a>
      </header>
      {blocked && (
        <p className="problem" role="alert">
          Close Spar in your other tabs, or reload, to finish updating.
        </p>
      )}
      <UpdatePrompt
        update={update}
        repository={repository}
        playing={pathname === "/play" && !over}
        revision={`${pathname} ${changes}`}
      />
      {/* Nothing is shown until it's known whether there's a rating. */}
      {profile === null && (
        <Routes>
          <Route path="/welcome" element={<Welcome onPick={pickLevel} problem={problem} />} />
          <Route path="*" element={<Navigate to="/welcome" replace />} />
        </Routes>
      )}
      {profile && (
        <Routes>
          <Route
            path="/"
            element={
              <Home
                repository={repository}
                profile={profile}
                onNewGame={startNewGame}
                onResume={resume}
                onResign={resignStored}
                onLoadFailed={loadFailed}
                problem={problem}
                install={install}
              />
            }
          />
          <Route
            path="/play"
            element={
              <PlayScreen
                createBot={createBot}
                newSetup={newSetup}
                session={session}
                save={save}
                discard={discard}
                problem={problem}
                onReplay={(id) => navigate(`/games/${id}`)}
                confirmNewGame={confirmNewGame}
                onOverChange={setOver}
              />
            }
          />
          <Route
            path="/settings"
            element={
              <Settings
                repository={repository}
                profile={profile}
                onDifficulty={chooseDifficulty}
                onRestore={restore}
                problem={problem}
              />
            }
          />
          <Route
            path="/games"
            element={
              <PastGames
                repository={repository}
                onNewGame={startNewGame}
                onResume={resume}
                onResign={resignStored}
                onLoadFailed={loadFailed}
                problem={problem}
              />
            }
          />
          <Route
            path="/games/:id"
            element={<Replay repository={repository} onLoadFailed={loadFailed} problem={problem} />}
          />
          {/* Where a level has just been picked. */}
          <Route path="/welcome" element={<Navigate to="/" replace state={{ welcomed: true }} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
      {limit && (
        <LimitDialog
          warning="Spar keeps 1,000 games. Finishing this one will remove your oldest. Save a backup first to keep it."
          onExport={() => downloadBackup(limit.games, profileRef.current!)}
          onContinue={() => limit.answer(true)}
          onCancel={() => limit.answer(false)}
        />
      )}
    </main>
  );
}

type PlayScreenProps = {
  createBot: () => BotPolicy;
  newSetup: () => GameSetup;
  session: ReturnType<typeof createSessionHolder>;
  save: (record: GameRecord) => Promise<{ change?: RatingChange } | undefined>;
  discard: (id: string) => void;
  problem?: string;
  onReplay: (id: string) => void;
  confirmNewGame: () => Promise<boolean>;
  onOverChange: (over: boolean) => void;
};

/** Play with the game in hand, or Home if there isn't one (FLOW-09). */
function PlayScreen({
  createBot,
  newSetup,
  session,
  save,
  discard,
  problem,
  onReplay,
  confirmNewGame,
  onOverChange,
}: PlayScreenProps) {
  const [start] = useState(() => {
    const held = session.get();
    if (!held) return undefined;
    const resumed = held.turn.game.moves.length > 0;
    return { ...held, turn: resumeTurn(held.turn, performance.now()), resumed };
  });

  if (!start) return <Navigate to="/" replace />;
  return (
    <Play
      createBot={createBot}
      newSetup={newSetup}
      start={start}
      save={save}
      discard={discard}
      problem={problem}
      onReplay={onReplay}
      confirmNewGame={confirmNewGame}
      onLeave={session.set}
      onOverChange={onOverChange}
    />
  );
}

function warn(error: unknown) {
  console.warn("Storage failed", error);
}

function warnNothing(error: unknown): undefined {
  warn(error);
}

function warnEmpty(error: unknown): GameRecord[] {
  warn(error);
  return [];
}
