import { useEffect, useId, useRef } from "react";
import "./dialog.css";

type ResignDialogProps = {
  onKeep: () => void;
  onResign: () => void;
};

/** Asks before resigning (RULES-08). Escape keeps playing. */
export function ResignDialog({ onKeep, onResign }: ResignDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const questionId = useId();

  useEffect(() => {
    // Opened as a modal, so the rest of the page is out of reach until it closes.
    if (!dialog.current!.open) dialog.current!.showModal();
    keep.current!.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby={questionId}
      onCancel={(event) => {
        // Escape. The browser would give focus back before saying it had closed, and
        // the button would do nothing if pressed in between.
        event.preventDefault();
        onKeep();
      }}
      onClose={onKeep}
    >
      <p id={questionId}>Resign this game?</p>
      <button ref={keep} type="button" onClick={onKeep}>
        Keep playing
      </button>
      <button type="button" onClick={onResign}>
        Resign
      </button>
    </dialog>
  );
}
