import { useEffect, useId, useRef } from "react";
import "./dialog.css";

type InProgressDialogProps = {
  onResume: () => void;
  onResign: () => void;
  onCancel: () => void;
};

/** Asks what to do with the unfinished game (FLOW-10). Escape cancels. */
export function InProgressDialog({ onResume, onResign, onCancel }: InProgressDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resume = useRef<HTMLButtonElement>(null);
  const questionId = useId();

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    resume.current!.focus();
  }, []);

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby={questionId} onClose={onCancel}>
      <p id={questionId}>You have a game in progress.</p>
      <button ref={resume} type="button" onClick={onResume}>
        Resume
      </button>
      <button type="button" onClick={onResign}>
        Resign
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </dialog>
  );
}
