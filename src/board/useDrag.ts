import type { Square } from "chess.js";
import { useRef, useState, type PointerEvent } from "react";

// How far the pointer must travel to count as a drag and not a wobbly tap.
const THRESHOLD = 6;

type Press = { from: Square; id: number; x: number; y: number; moved: boolean };
type Drag = { from: Square; position: string; x: number; y: number };

type DragOptions = {
  /** A drag only counts for the position it started in. */
  position: string;
  canDrag: (square: Square) => boolean;
  onStart: (from: Square) => void;
  /** `to` is null when the piece is released off the board. */
  onDrop: (from: Square, to: Square | null) => void;
};

/** Dragging with a mouse, finger or pen, all through pointer events. */
export function useDrag({ position, canDrag, onStart, onDrop }: DragOptions) {
  const press = useRef<Press>(undefined);
  const justDragged = useRef(false);
  const [drag, setDrag] = useState<Drag>();

  function end() {
    press.current = undefined;
    setDrag(undefined);
  }

  function handlersFor(square: Square) {
    return {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (press.current || !event.isPrimary || event.button !== 0 || !canDrag(square)) return;
        const { pointerId: id, clientX: x, clientY: y } = event;
        press.current = { from: square, id, x, y, moved: false };
        // Keep receiving the events when the pointer leaves the square.
        event.currentTarget.setPointerCapture?.(id);
      },
      onPointerMove(event: PointerEvent) {
        const current = press.current;
        if (!current || current.id !== event.pointerId) return;
        const x = event.clientX - current.x;
        const y = event.clientY - current.y;
        if (!current.moved) {
          if (Math.hypot(x, y) < THRESHOLD) return;
          current.moved = true;
          onStart(current.from);
        }
        setDrag({ from: current.from, position, x, y });
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        const current = press.current;
        if (!current || current.id !== event.pointerId) return;
        end();
        if (!current.moved) return; // A tap: the click handler deals with it.

        // The browser may send a click next. It must not select anything.
        justDragged.current = true;
        setTimeout(() => (justDragged.current = false));

        const under = document
          .elementFromPoint(event.clientX, event.clientY)
          ?.closest<HTMLElement>("[data-square]");
        const onThisBoard = under && event.currentTarget.closest('[role="grid"]')?.contains(under);
        onDrop(current.from, onThisBoard ? (under.dataset.square as Square) : null);
      },
      onPointerCancel: end,
    };
  }

  return {
    dragging: drag?.position === position ? drag : undefined,
    handlersFor,
    /** True for the click that can follow a drag. */
    isClickAfterDrag: () => justDragged.current,
  };
}
