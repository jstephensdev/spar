import type { Color, PieceSymbol } from "chess.js";
import type { KeyboardEvent, MouseEvent } from "react";
import { Piece } from "./Piece";

const CHOICES = [
  ["q", "Queen"],
  ["r", "Rook"],
  ["b", "Bishop"],
  ["n", "Knight"],
] as const;

type PromotionPickerProps = {
  color: Color;
  onChoose: (piece: PieceSymbol) => void;
  onCancel: () => void;
};

/** A modal dialog over the board. Escape or a click outside it cancels. */
export function PromotionPicker({ color, onChoose, onCancel }: PromotionPickerProps) {
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") onCancel();
    if (event.key !== "Tab") return;

    // Keep Tab inside the dialog, wrapping at both ends.
    const buttons = [...event.currentTarget.querySelectorAll("button")];
    const [first, last] = [buttons[0], buttons.at(-1)];
    const leaving = event.shiftKey ? first : last;
    if (event.target !== leaving) return;
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }

  function handleBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) onCancel();
  }

  return (
    // The backdrop is only a shortcut for pointers: keyboards have Escape and Cancel.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="picker-backdrop" onClick={handleBackdrop}>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        className="picker"
        role="dialog"
        aria-modal="true"
        aria-label="Promote pawn to"
        onKeyDown={handleKey}
      >
        {CHOICES.map(([type, name]) => (
          <button
            key={type}
            type="button"
            // Focus moves into a dialog when it opens.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={type === "q"}
            onClick={() => onChoose(type)}
          >
            <Piece color={color} type={type} />
            {name}
          </button>
        ))}
        <button type="button" className="picker-cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
