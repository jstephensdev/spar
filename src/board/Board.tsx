import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import { Piece, pieceName } from "./Piece";
import { PromotionPicker } from "./PromotionPicker";
import { useDrag } from "./useDrag";
import "./Board.css";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const;

// Steps as [rows, columns] on screen, so they are the same from either side.
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export type BoardMove = { from: Square; to: Square; promotion?: PieceSymbol };

type BoardProps = {
  /** The position to show, as FEN. */
  position: string;
  /** The player's color, whose side is at the bottom. */
  orientation: Color;
  /** The moves that can be made now. `captured` is set when a move takes a piece. */
  legalMoves: readonly (BoardMove & { captured?: string })[];
  /** False on the bot's turn, after a game and in replay. */
  inputEnabled: boolean;
  /** The move that led to this position, to highlight. */
  lastMove?: BoardMove;
  /** The square of a king in check, to highlight. */
  checkSquare?: Square;
  /** Called when the player picks a move. The board doesn't change the position. */
  onMove: (move: BoardMove) => void;
};

export function Board({
  position,
  orientation,
  legalMoves,
  inputEnabled,
  lastMove,
  checkSquare,
  onMove,
}: BoardProps) {
  // chess.js only reads the FEN here. The board holds no game logic.
  const chess = new Chess(position);
  const ranks = orientation === "w" ? RANKS : [...RANKS].reverse();
  const files = orientation === "w" ? FILES : [...FILES].reverse();

  // Only one square can be reached with Tab: the last one that had focus, or
  // the bottom left one before that.
  const [lastFocused, setLastFocused] = useState<Square>();
  const tabStop = lastFocused ?? `${files[0]!}${ranks[7]!}`;

  // A selection only counts for the position it was made in.
  const [selection, setSelection] = useState<{ square: Square; position: string }>();
  const selected = inputEnabled && selection?.position === position ? selection.square : undefined;
  const destinations = legalMoves.filter((move) => move.from === selected);
  const legalMoveId = useId();
  const gridRef = useRef<HTMLDivElement>(null);

  // A pawn move waiting for the player to say what the pawn becomes.
  const [pending, setPending] = useState<{ from: Square; to: Square; position: string }>();
  const promoting = inputEnabled && pending?.position === position ? pending : undefined;

  // If the game ends while the picker is open, it closes, and focus returns to
  // the board instead of being lost with it.
  const cutShort = inputEnabled ? undefined : pending?.to;
  useLayoutEffect(() => {
    if (!cutShort || document.activeElement !== document.body) return;
    gridRef.current?.querySelector<HTMLElement>(`[data-square="${cutShort}"]`)?.focus();
  }, [cutShort]);

  // Only the side to move has pieces that can be selected.
  const isOwn = (square: Square) => chess.get(square)?.color === chess.turn();

  /** Makes the move, or opens the picker first. False if it isn't legal. */
  function tryMove(from: Square, to: Square) {
    const move = legalMoves.find((legal) => legal.from === from && legal.to === to);
    if (!move) return false;
    if (move.promotion) setPending({ from, to, position });
    else onMove({ from, to });
    setSelection(undefined);
    return true;
  }

  function choose(square: Square) {
    if (!inputEnabled) return;
    if (selected && tryMove(selected, square)) return;
    setSelection(isOwn(square) && square !== selected ? { square, position } : undefined);
  }

  const { dragging, handlersFor, isClickAfterDrag } = useDrag({
    position,
    canDrag: (square) => inputEnabled && isOwn(square),
    onStart: (from) => setSelection({ square: from, position }),
    onDrop(from, to) {
      // Input may have been switched off during the drag.
      if (!inputEnabled || from === to) return;
      if (to && tryMove(from, to)) {
        gridRef.current?.querySelector<HTMLElement>(`[data-square="${to}"]`)?.focus();
      } else {
        setSelection(undefined);
      }
    },
  });

  function closePicker(promotion?: PieceSymbol) {
    if (!promoting) return;
    const { from, to } = promoting;
    // Redraw first: the board can't take focus while the picker is open.
    flushSync(() => setPending(undefined));
    gridRef.current?.querySelector<HTMLElement>(`[data-square="${to}"]`)?.focus();
    if (promotion) onMove({ from, to, promotion });
  }

  function handleKey(
    event: KeyboardEvent<HTMLDivElement>,
    square: Square,
    row: number,
    column: number,
  ) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); // Space would otherwise scroll the page.
      choose(square);
    } else if (event.key === "Escape") {
      setSelection(undefined);
    } else {
      moveFocus(event, row, column);
    }
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>, row: number, column: number) {
    const step = ARROWS[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault(); // Arrow keys would otherwise scroll the page.

    const next = event.currentTarget
      .closest('[role="grid"]')
      ?.querySelectorAll('[role="row"]')
      [row + step[0]]?.querySelectorAll<HTMLElement>('[role="gridcell"]')[column + step[1]];
    next?.focus(); // Nothing happens at the edge of the board.
  }

  return (
    <div className="board-area">
      <div
        ref={gridRef}
        inert={Boolean(promoting)}
        className="board"
        role="grid"
        aria-label="Chess board"
        aria-readonly={!inputEnabled || undefined}
      >
        {ranks.map((rank, row) => (
          <div className="board-row" role="row" key={rank}>
            {files.map((file, column) => {
              const square = `${file}${rank}` as const;
              const piece = chess.get(square);
              const move = destinations.find((destination) => destination.to === square);
              const drag = inputEnabled && dragging?.from === square ? dragging : undefined;

              return (
                <div
                  className="board-square"
                  role="gridcell"
                  key={file}
                  aria-label={`${square}, ${piece ? pieceName(piece) : "empty"}`}
                  aria-selected={square === selected || undefined}
                  aria-describedby={move ? legalMoveId : undefined}
                  data-square={square}
                  data-last-move={square === lastMove?.from || square === lastMove?.to || undefined}
                  data-check={square === checkSquare || undefined}
                  data-marker={move && (move.captured ? "capture" : "move")}
                  // The top left square is light from either side.
                  data-shade={(row + column) % 2 === 0 ? "light" : "dark"}
                  tabIndex={square === tabStop ? 0 : -1}
                  onFocus={() => setLastFocused(square)}
                  data-dragging={drag ? true : undefined}
                  style={
                    drag &&
                    ({ "--drag-x": `${drag.x}px`, "--drag-y": `${drag.y}px` } as CSSProperties)
                  }
                  onClick={() => {
                    if (!isClickAfterDrag()) choose(square);
                  }}
                  {...handlersFor(square)}
                  onKeyDown={(event) => handleKey(event, square, row, column)}
                >
                  {piece && <Piece {...piece} />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {/* Read out after the name of each marked square. */}
      <span id={legalMoveId} hidden>
        Legal move
      </span>
      {promoting && (
        <PromotionPicker
          color={chess.turn()}
          onChoose={closePicker}
          onCancel={() => closePicker()}
        />
      )}
    </div>
  );
}
