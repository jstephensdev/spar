import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Board, type BoardMove } from "../board/Board";
import { MoveInput } from "../board/MoveInput";
import type { BotPolicy } from "../engine/botPolicy";
import { chooseBotMove } from "../engine/botTurn";
import { describeMove } from "../game/describeMove";
import { newClock, pause, resume, timeLeft } from "../game/clock";
import { describeOutcome } from "../game/describeOutcome";
import { newGame, type Game } from "../game/newGame";
import { gameOutcome, playMove, resign, timeOut } from "../game/playMove";
import { replay } from "../game/rules";
import type { GameSetup, RatingChange } from "../rating/ratedGame";
import { DIFFICULTIES } from "./difficulties";
import { MoveList } from "./MoveList";
import { toRecord, type GameRecord } from "../storage/gameRecord";
import { PlayerClock } from "./PlayerClock";
import { sayChange, showChange } from "./ratingChange";
import { ResignDialog } from "./ResignDialog";
import { newSession, type Session } from "./session";
import { Robot } from "./Robot";
import "./Play.css";

type PlayProps = {
  /** Makes the opponent, the first time it has to move. */
  createBot: () => BotPolicy;
  /** Settles the bot's strength for another game. */
  newSetup: () => GameSetup;
  /** The game to show, new or resumed. A new one is made without it. */
  start?: Session & { resumed: boolean };
  /** The game to start with, for tests. */
  firstGame?: Game;
  /** Stores the game, and says how a finished one changed the rating. */
  save?: (record: GameRecord) => Promise<{ change?: RatingChange } | undefined> | void;
  /** Removes it from storage. */
  discard?: (id: string) => void;
  /** What has gone wrong with storage. */
  problem?: string;
  /** Opens the replay of a finished game. */
  onReplay?: (id: string) => void;
  /** Asks, if need be, before another game is started. */
  confirmNewGame?: () => Promise<boolean>;
  /** Says whether there's no longer a game being played. */
  onOverChange?: (over: boolean) => void;
  /** Called on leaving Play, with the game if it's unfinished. */
  onLeave?: (session: Session | undefined) => void;
};

/** A game against the bot. */
export function Play({
  createBot,
  newSetup,
  start,
  firstGame,
  save,
  discard,
  problem,
  onReplay,
  confirmNewGame,
  onLeave,
  onOverChange,
}: PlayProps) {
  // The game and the player's clock, which change together with each move.
  const [{ game, clock }, setTurn] = useState(
    () => start?.turn ?? { game: firstGame ?? newGame(), clock: newClock() },
  );
  // What the game is stored as.
  const [stored, setStored] = useState(() => start ?? newSession({ game, clock }, newSetup()));
  const [resumed, setResumed] = useState(start?.resumed ?? false);
  const [announcement, setAnnouncement] = useState("");
  const [botFailed, setBotFailed] = useState(false);
  // How the finished game changed the rating, once it's been saved.
  const [counted, setCounted] = useState<{ id: string; change: RatingChange }>();
  // Counts the games, so that each one gets a fresh board and move box.
  const [gameNumber, setGameNumber] = useState(1);
  const boardArea = useRef<HTMLDivElement>(null);
  const [askingToResign, setAskingToResign] = useState(false);
  const resignButton = useRef<HTMLButtonElement>(null);
  const newGameButton = useRef<HTMLButtonElement>(null);
  const chess = replay(game.moves);
  const legalMoves = chess.moves({ verbose: true });
  const outcome = gameOutcome(game, chess);
  const playing = !outcome;
  const botsTurn = playing && chess.turn() !== game.playerColor;
  const inputEnabled = playing && !botsTurn;

  function play({ from, to, promotion }: BoardMove) {
    const next = playMove({ game, clock }, { from, to, promotion }, performance.now());
    setTurn(next);
    // The time may have run out just before the move arrived.
    if (next.game.lostBy) return announceLoss(next.game);
    const after = replay(game.moves);
    const made = after.move({ from, to, promotion });
    setAnnouncement(describeMove(made, after, game.playerColor));
  }

  function announceLoss(lost: Game) {
    setAnnouncement(describeOutcome(gameOutcome(lost)!, lost.playerColor));
  }

  // Watches for the running clock reaching zero (CLOCK-05).
  const checkTime = useEffectEvent(() => {
    const next = timeOut({ game, clock }, performance.now());
    if (next.game === game) return;
    setTurn(next);
    announceLoss(next.game);
  });
  const clockRunning = playing && clock.since !== undefined;
  useEffect(() => {
    if (!clockRunning) return;
    const timer = setInterval(checkTime, 100);
    return () => clearInterval(timer);
  }, [clockRunning]);

  function keepPlaying() {
    // Close first: the button can't take focus while the dialog is open.
    flushSync(() => setAskingToResign(false));
    resignButton.current?.focus();
  }

  function confirmResign() {
    const next = resign({ game, clock }, performance.now());
    setTurn(next);
    announceLoss(next.game);
  }

  // If the game ends while Resign is asking, by resigning or on time, the dialog
  // closes. Focus moves to New game instead of being lost with it.
  const dialogCutShort = askingToResign && !playing;
  useLayoutEffect(() => {
    if (dialogCutShort) newGameButton.current?.focus();
  }, [dialogCutShort]);

  // Another tab or app, a call or a locked screen (CLOCK-09).
  const [hidden, setHidden] = useState(() => document.visibilityState === "hidden");
  const bot = useRef<BotPolicy>(undefined);
  const visibilityChanged = useEffectEvent(() => {
    const nowHidden = document.visibilityState === "hidden";
    const now = performance.now();
    // Applied at once, so that the bot's turn is called off before anything else.
    flushSync(() => {
      setHidden(nowHidden);
      setTurn((turn) => ({
        ...turn,
        clock: nowHidden ? pause(turn.clock, now) : resume(turn.clock, now),
      }));
    });
    // Stops the engine mid-search. A new one is made when the page is back.
    if (nowHidden && botsTurn) {
      bot.current?.quit();
      bot.current = undefined;
    }
  });
  useEffect(() => {
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => document.removeEventListener("visibilitychange", visibilityChanged);
  }, []);
  useEffect(
    () => () => {
      bot.current?.quit();
      bot.current = undefined;
    },
    [],
  );

  function store(now: number) {
    const { id, startedAt, setup } = stored;
    const saved = { ...setup, id, startedAt, savedAt: Date.now() };
    void save?.(toRecord({ game, clock }, saved, now))?.then((result) => {
      const change = result?.change;
      if (!change) return;
      setCounted({ id, change });
      // After the result, which has been announced already.
      setAnnouncement((said) => `${said} ${sayChange(change)}`);
    });
  }

  // Saved after every move, from the player's first (STORE-01), and when it ends.
  const gameChanged = useEffectEvent(() => {
    if (clock.moved || outcome) store(performance.now());
  });
  useEffect(() => gameChanged(), [game]);

  // Leaving for another screen keeps the time used so far (FLOW-15).
  const leave = useEffectEvent(() => {
    // A game the bot dropped out of is gone, so it mustn't be saved again.
    if (outcome || botFailed) return onLeave?.(undefined);
    const now = performance.now();
    if (clock.moved) store(now);
    const stopped = { leftMs: timeLeft(clock, now), moved: clock.moved };
    onLeave?.({ ...stored, turn: { game, clock: stopped } });
  });
  useEffect(() => () => leave(), []);

  // Game over is a screen of its own to a screen reader (FLOW-07, A11Y-12).
  const finished = !playing;
  useEffect(() => {
    document.title = finished ? "Game over · Spar" : "Play · Spar";
  }, [finished]);

  const over = !playing || botFailed;
  const overChanged = useEffectEvent((value: boolean) => onOverChange?.(value));
  useEffect(() => {
    overChanged(over);
    // The next game starts out unfinished.
    return () => overChanged(false);
  }, [over]);

  // Arriving from Home, focus goes to the board rather than being lost (A11Y-03).
  const arrive = useEffectEvent(() => {
    if (start) focusBoard({ preventScroll: true });
  });
  useEffect(() => arrive(), []);

  // Said a moment after the live region appears, so that it's noticed (RULES-14).
  useEffect(() => {
    const color = game.playerColor === "w" ? "White" : "Black";
    const soon = setTimeout(
      () =>
        setAnnouncement(
          (said) => said || `${resumed ? "Game resumed" : "New game"}. You play ${color}.`,
        ),
      100,
    );
    return () => clearTimeout(soon);
  }, [game.playerColor, resumed]);

  async function startNewGame() {
    if (confirmNewGame && !(await confirmNewGame())) return;
    // A new game gets a new engine, which knows nothing of the last one.
    bot.current?.quit();
    bot.current = undefined;
    // Redraw first, so that the new board can be given focus.
    const next = { game: newGame(game), clock: newClock() };
    flushSync(() => {
      setTurn(next);
      setStored(newSession(next, newSetup()));
      setResumed(false);
      setGameNumber(gameNumber + 1);
      setAnnouncement("");
      setBotFailed(false);
      setAskingToResign(false);
    });
    focusBoard();
  }

  /** Focuses the board's one tab stop. */
  function focusBoard(options?: FocusOptions) {
    boardArea.current
      ?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')
      ?.focus(options);
  }

  const playBotMove = useEffectEvent(play);
  // The game has no result, so it isn't kept (BOT-12).
  const botGaveUp = useEffectEvent(() => {
    setBotFailed(true);
    discard?.(stored.id);
  });
  useEffect(() => {
    if (!botsTurn || hidden) return;
    let calledOff = false;
    bot.current ??= createBot();
    const { botTargetRating: targetRating, seed } = stored.setup;
    chooseBotMove(replay(game.moves), bot.current, { targetRating, seed }).then(
      (move) => {
        if (!calledOff) playBotMove(move);
      },
      (error: unknown) => {
        // Calling a turn off also stops the engine, which isn't a failure.
        if (calledOff) return;
        console.warn("The bot failed", error);
        botGaveUp();
      },
    );
    return () => {
      calledOff = true;
    };
  }, [game, botsTurn, hidden, createBot, stored.setup]);

  return (
    // One column, or a panel beside the board on a sideways screen (RESP-02, RESP-03).
    <div className="play">
      <div className="opponent">
        <Robot />
        Bot
        {botFailed && (
          <p className="problem" role="alert">
            The bot stopped working. Reload the page to start a new game.
          </p>
        )}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
      </div>
      <div ref={boardArea} className="play-board">
        <Board
          key={gameNumber}
          position={chess.fen()}
          orientation={game.playerColor}
          legalMoves={legalMoves}
          inputEnabled={inputEnabled}
          lastMove={chess.history({ verbose: true }).at(-1)}
          checkSquare={
            chess.inCheck() ? chess.findPiece({ type: "k", color: chess.turn() })[0] : undefined
          }
          onMove={play}
        />
      </div>
      <div className="panel">
        <PlayerClock clock={clock} />
        {outcome && (
          <div className="game-over">
            <h2>Game over</h2>
            {/* Already announced with the last move. */}
            <p>{describeOutcome(outcome, game.playerColor)}</p>
            {/* The buttons come first, to be on screen on a small phone. */}
            <button
              ref={newGameButton}
              className="primary"
              type="button"
              onClick={() => void startNewGame()}
            >
              New game
            </button>
            {onReplay && (
              <button type="button" onClick={() => onReplay(stored.id)}>
                Replay
              </button>
            )}
            {counted?.id === stored.id && <p>{showChange(counted.change)}</p>}
            <p>{`Difficulty: ${DIFFICULTIES[stored.setup.mode].name}`}</p>
          </div>
        )}
        <MoveList moves={chess.history()} />
        {/* A game the bot has dropped out of has no result, so it can't be resigned. */}
        {playing && !botFailed && (
          <div className="controls">
            <button ref={resignButton} type="button" onClick={() => setAskingToResign(true)}>
              Resign
            </button>
          </div>
        )}
        {playing && askingToResign && (
          <ResignDialog onKeep={keepPlaying} onResign={confirmResign} />
        )}
        <MoveInput
          key={`moves-${gameNumber}`}
          legalMoves={legalMoves}
          inputEnabled={inputEnabled}
          onMove={play}
        />
        {/* A polite live region. It must be on the page before its text changes. */}
        <p role="status" className="visually-hidden">
          {announcement}
        </p>
      </div>
    </div>
  );
}
