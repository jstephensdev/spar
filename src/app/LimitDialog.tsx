import { useEffect, useId, useRef } from "react";
import "./dialog.css";

type LimitDialogProps = {
  /** What's about to be lost. */
  warning: string;
  /** Downloads a backup. The question stays open (STORE-13). */
  onExport: () => void;
  onContinue: () => void;
  onCancel: () => void;
};

/** Warns before old games are removed. Escape cancels. */
export function LimitDialog({ warning, onExport, onContinue, onCancel }: LimitDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const warningId = useId();

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    exportButton.current!.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby={warningId}
      onCancel={(event) => {
        // Escape. The browser would give focus back before saying it had closed, and
        // the button would do nothing if pressed in between.
        event.preventDefault();
        onCancel();
      }}
      onClose={onCancel}
    >
      <p id={warningId}>{warning}</p>
      <button ref={exportButton} type="button" onClick={onExport}>
        Save a backup
      </button>
      <button type="button" onClick={onContinue}>
        Continue
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </dialog>
  );
}
