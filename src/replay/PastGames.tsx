import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation, useSearchParams } from "react-router";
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

const PAGE_SIZE = 20;

type FilterName = "result" | "difficulty" | "color";

/** Each filter's choices, and the test a game must pass for each (REPLAY-16). */
const FILTERS: Record<
  FilterName,
  { label: string; options: [value: string, text: string][]; of: (game: FinishedGame) => string }
> = {
  result: {
    label: "Result",
    options: [
      ["won", "Won"],
      ["lost", "Lost"],
      ["draw", "Draw"],
    ],
    of: ({ outcome, playerColor }) => {
      if (outcome.kind === "draw") return "draw";
      return outcome.winner === playerColor ? "won" : "lost";
    },
  },
  difficulty: {
    label: "Difficulty",
    options: Object.entries(DIFFICULTIES).map(([mode, { name }]) => [mode, name]),
    of: (game) => game.mode,
  },
  color: {
    label: "Color",
    options: [
      ["w", "White"],
      ["b", "Black"],
    ],
    of: (game) => game.playerColor,
  },
};

const FILTER_NAMES = Object.keys(FILTERS) as FilterName[];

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
  const heading = useRef<HTMLHeadingElement>(null);
  // Set by a page link, so that arriving by Back doesn't move focus.
  const turningPage = useRef(false);
  const firstFilter = useRef<HTMLSelectElement>(null);
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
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

  useEffect(() => {
    if (!turningPage.current) return;
    turningPage.current = false;
    heading.current?.focus();
  }, [search]);

  const all = (loaded?.games ?? []).filter((record) => record.status === "finished");
  // A choice that isn't offered is the same as none.
  const chosen = FILTER_NAMES.map((name) => ({
    name,
    value: FILTERS[name].options.find(([value]) => value === params.get(name))?.[0] ?? "",
  }));
  const filtering = chosen.some(({ value }) => value);
  const games = all.filter((game) =>
    chosen.every(({ name, value }) => !value || FILTERS[name].of(game) === value),
  );
  const lastPage = Math.max(1, Math.ceil(games.length / PAGE_SIZE));
  const page = Math.min(Math.max(Math.trunc(Number(params.get("page"))) || 1, 1), lastPage);

  /** Replaces this address, so that Back leaves the list rather than undoing a filter. */
  function filter(name: FilterName, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    setParams(next, { replace: true });
  }

  function clearFilters() {
    setParams({}, { replace: true });
    // The button goes, so focus moves to where the filters start.
    firstFilter.current?.focus();
  }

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
      <h2 ref={heading} tabIndex={-1}>
        Past games
      </h2>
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
      {all.length > 0 && (
        <>
          <div className="filters">
            {chosen.map(({ name, value }, index) => (
              <label key={name}>
                {FILTERS[name].label}
                <select
                  ref={index === 0 ? firstFilter : undefined}
                  value={value}
                  onChange={(event) => filter(name, event.target.value)}
                >
                  <option value="">All</option>
                  {FILTERS[name].options.map(([option, text]) => (
                    <option key={option} value={option}>
                      {text}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {filtering && (
              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
          <p className="count" role="status">
            {countText(games.length, page, lastPage)}
          </p>
          {games.length > 0 && (
            <GameList games={games.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} />
          )}
          {lastPage > 1 && (
            <Pages page={page} last={lastPage} onTurn={() => (turningPage.current = true)} />
          )}
        </>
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

const month = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

const SYMBOLS = { Won: "✓", Lost: "✕", Draw: "=" };

type FinishedGame = Extract<GameRecord, { status: "finished" }>;

/** The games, in the order given, under a heading for each month (REPLAY-14). */
function GameList({ games }: { games: FinishedGame[] }) {
  const months = new Map<string, FinishedGame[]>();
  for (const record of games) {
    const name = month.format(record.endedAt);
    months.set(name, [...(months.get(name) ?? []), record]);
  }

  return (
    // Safari forgets that a list without bullets is a list, unless it's said.
    // eslint-disable-next-line jsx-a11y/no-redundant-roles
    <ul role="list" aria-label="Past games">
      {[...months].map(([name, inMonth]) => (
        <li key={name}>
          <h3 id={monthId(name)}>{name}</h3>
          {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
          <ul role="list" aria-labelledby={monthId(name)}>
            {inMonth.map((record) => (
              <li key={record.id}>
                <Link to={`/games/${record.id}`}>
                  <Row record={record} />
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

const monthId = (name: string) => `month-${name.replace(/\s+/g, "-")}`;

function Row({ record }: { record: FinishedGame }) {
  const summary = summarizeOutcome(record.outcome, record.playerColor);
  // "Won on time" is the result, Won, and then how: on time.
  const [, result, how] = /^(Won|Lost|Draw):? (.*)$/.exec(summary)! as unknown as [
    string,
    keyof typeof SYMBOLS,
    string,
  ];
  // Full moves: White's and Black's together.
  const moves = Math.ceil(fromRecord(record).game.moves.length / 2);
  const details = [
    DIFFICULTIES[record.mode].name,
    // Yours from before the game, and the bot's.
    `You ${Math.round(record.playerRatingBefore)}, bot ${Math.round(record.botRating)}`,
    `as ${record.playerColor === "w" ? "White" : "Black"}`,
    `${moves} ${moves === 1 ? "move" : "moves"}`,
  ];

  // The spaces keep the words apart when the row is read as one sentence.
  return (
    <>
      <span className={`result ${result.toLowerCase()}`}>
        <span aria-hidden="true">{SYMBOLS[result]}</span>
        {result}
      </span>{" "}
      <span className="how">{how}</span> <span className="date">{date.format(record.endedAt)}</span>{" "}
      <span className="details">{details.join(" · ")}</span>
    </>
  );
}

function countText(count: number, page: number, last: number) {
  if (count === 0) return "No games match these filters.";
  const games = `${count} ${count === 1 ? "game" : "games"}`;
  return last > 1 ? `Page ${page} of ${last} · ${games}` : games;
}

type PagesProps = { page: number; last: number; onTurn: () => void };

/** Links to the other pages (REPLAY-15). */
function Pages({ page, last, onTurn }: PagesProps) {
  const [params] = useSearchParams();
  const to = (number: number) => {
    const next = new URLSearchParams(params);
    next.set("page", String(number));
    return { search: `?${next}` };
  };
  const link = (name: string, number: number) => (
    <Link to={to(number)} onClick={onTurn}>
      {name}
    </Link>
  );
  const numbers = [...new Set([1, page - 1, page, page + 1, last])]
    .filter((number) => number >= 1 && number <= last)
    .sort((a, b) => a - b);

  return (
    <nav className="pages" aria-label="Pages">
      {page > 1 && link("First", 1)}
      {page > 1 && link("Previous", page - 1)}
      {numbers.map((number, index) => (
        <Fragment key={number}>
          {number - (numbers[index - 1] ?? 0) > 1 && <span className="gap">…</span>}
          <Link
            className="number"
            to={to(number)}
            onClick={onTurn}
            aria-label={`Page ${number}`}
            aria-current={number === page ? "page" : undefined}
          >
            {number}
          </Link>
        </Fragment>
      ))}
      {page < last && link("Next", page + 1)}
      {page < last && link("Last", last)}
    </nav>
  );
}
