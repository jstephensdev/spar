import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Board, type BoardMove } from "../board/Board";
import { MoveInput } from "../board/MoveInput";
import type { BotPolicy } from "../engine/botPolicy";
import { chooseBotMove } from "../engine/botTurn";
import { describeMove } from "../game/describeMove";
import { newClock, pause, resume } from "../game/clock";
import { describeOutcome } from "../game/describeOutcome";
import { newGame, type Game } from "../game/newGame";
import { gameOutcome, playMove, resign, timeOut } from "../game/playMove";
import { replay } from "../game/rules";
import { MoveList } from "./MoveList";
import { PlayerClock } from "./PlayerClock";
import { ResignDialog } from "./ResignDialog";
import robot from "./robot.svg";
import "./Play.css";

type PlayProps = {
  /** Makes the opponent, the first time it has to move. */
  createBot: () => BotPolicy;
  /** The game to start with, for tests. */
  firstGame?: Game;
};

/** A game against the bot. */
export function Play({ createBot, firstGame }: PlayProps) {
  // The game and the player's clock, which change together with each move.
  const [{ game, clock }, setTurn] = useState(() => ({
    game: firstGame ?? newGame(),
    clock: newClock(),
  }));
  const [announcement, setAnnouncement] = useState("");
  const [botFailed, setBotFailed] = useState(false);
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

  // Said a moment after the live region appears, so that it's noticed (RULES-14).
  useEffect(() => {
    const color = game.playerColor === "w" ? "White" : "Black";
    const soon = setTimeout(
      () => setAnnouncement((said) => said || `New game. You play ${color}.`),
      100,
    );
    return () => clearTimeout(soon);
  }, [game.playerColor]);

  function startNewGame() {
    // A new game gets a new engine, which knows nothing of the last one.
    bot.current?.quit();
    bot.current = undefined;
    // Redraw first, so that the new board can be given focus.
    flushSync(() => {
      setTurn({ game: newGame(game), clock: newClock() });
      setGameNumber(gameNumber + 1);
      setAnnouncement("");
      setBotFailed(false);
      setAskingToResign(false);
    });
    boardArea.current?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')?.focus();
  }

  const playBotMove = useEffectEvent(play);
  useEffect(() => {
    if (!botsTurn || hidden) return;
    let calledOff = false;
    bot.current ??= createBot();
    chooseBotMove(replay(game.moves), bot.current).then(
      (move) => {
        if (!calledOff) playBotMove(move);
      },
      (error: unknown) => {
        // Calling a turn off also stops the engine, which isn't a failure.
        if (calledOff) return;
        console.warn("The bot failed", error);
        setBotFailed(true);
      },
    );
    return () => {
      calledOff = true;
    };
  }, [game, botsTurn, hidden, createBot]);

  return (
    // One column, or a panel beside the board on a sideways screen (RESP-02, RESP-03).
    <div className="play">
      <div className="opponent">
        <img src={robot} alt="" />
        Bot
        {botFailed && (
          <p className="bot-failed" role="alert">
            The bot stopped working. Reload the page to start a new game.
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
        {outcome && (
          <div className="game-over">
            {/* Already announced with the last move. */}
            <p>{describeOutcome(outcome, game.playerColor)}</p>
            <button ref={newGameButton} type="button" onClick={startNewGame}>
              New game
            </button>
          </div>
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
