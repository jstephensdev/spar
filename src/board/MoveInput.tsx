import type { Move } from "chess.js";
import { useId, useState, type FormEvent } from "react";
import { parseMove } from "../game/parseMove";
import type { BoardMove } from "./Board";
import "./MoveInput.css";

type MoveInputProps = {
  legalMoves: readonly Move[];
  inputEnabled: boolean;
  onMove: (move: BoardMove) => void;
};

/** A text box for making moves in algebraic notation. */
export function MoveInput({ legalMoves, inputEnabled, onMove }: MoveInputProps) {
  // Closed on phones, so the on-screen keyboard doesn't cover the board (RESP-08).
  const [startsOpen] = useState(() => window.matchMedia("(min-width: 600px)").matches);
  const [text, setText] = useState("");
  // Counting attempts makes a repeated message get read out again.
  const [problem, setProblem] = useState<{ message: string; attempt: number }>();
  const inputId = useId();
  const errorId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = inputEnabled
      ? parseMove(text, legalMoves)
      : { error: "You can't move right now." };

    if ("error" in parsed) {
      setProblem({ message: parsed.error, attempt: (problem?.attempt ?? 0) + 1 });
      return;
    }
    const { from, to, promotion } = parsed.move;
    onMove({ from, to, promotion });
    setText("");
    setProblem(undefined);
  }

  return (
    <details className="move-input" open={startsOpen}>
      <summary>Type a move</summary>
      <form onSubmit={submit}>
        <label htmlFor={inputId}>Move</label>
        <input
          id={inputId}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setProblem(undefined);
          }}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? errorId : undefined}
          // Phone keyboards would otherwise "correct" notation.
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button type="submit">Play</button>
      </form>
      <div id={errorId} role="alert">
        {problem && <p key={problem.attempt}>{problem.message}</p>}
      </div>
    </details>
  );
}
