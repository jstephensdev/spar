import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Board, type BoardMove } from "../board/Board";
import { MoveInput } from "../board/MoveInput";
import type { BotPolicy } from "../engine/botPolicy";
import { chooseBotMove } from "../engine/botTurn";
import { describeMove } from "../game/describeMove";
import { newGame, type Game } from "../game/newGame";
import { outcomeOf, replay } from "../game/rules";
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
  const [game, setGame] = useState(() => firstGame ?? newGame());
  const [announcement, setAnnouncement] = useState("");
  const [botFailed, setBotFailed] = useState(false);
  const chess = replay(game.moves);
  const legalMoves = chess.moves({ verbose: true });
  const playing = !outcomeOf(chess);
  const botsTurn = playing && chess.turn() !== game.playerColor;
  const inputEnabled = playing && !botsTurn;

  function play({ from, to, promotion }: BoardMove) {
    const after = replay(game.moves);
    const made = after.move({ from, to, promotion });
    setAnnouncement(describeMove(made, after, game.playerColor));
    setGame({ ...game, moves: [...game.moves, { from, to, promotion }] });
  }

  const bot = useRef<BotPolicy>(undefined);
  useEffect(
    () => () => {
      bot.current?.quit();
      bot.current = undefined;
    },
    [],
  );

  const playBotMove = useEffectEvent(play);
  useEffect(() => {
    if (!botsTurn) return;
    const turn = new AbortController();
    bot.current ??= createBot();
    chooseBotMove(replay(game.moves), bot.current).then(
      (move) => {
        if (!turn.signal.aborted) playBotMove(move);
      },
      (error: unknown) => {
        // Calling a turn off also stops the engine, which isn't a failure.
        if (turn.signal.aborted) return;
        console.warn("The bot failed", error);
        setBotFailed(true);
      },
    );
    return () => turn.abort();
  }, [game, botsTurn, createBot]);

  return (
    <>
      <div className="opponent">
        <img src={robot} alt="" />
        Bot
        {botFailed && (
          <p className="bot-failed" role="alert">
            The bot stopped working. Reload the page to start a new game.
          </p>
        )}
      </div>
      <Board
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
      <MoveInput legalMoves={legalMoves} inputEnabled={inputEnabled} onMove={play} />
      {/* A polite live region. It must be on the page before its text changes. */}
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </>
  );
}
