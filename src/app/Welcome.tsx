import { useEffect } from "react";
import { Robot } from "./Robot";
import { STARTING_LEVELS } from "../rating/levels";
import "./Welcome.css";

type WelcomeProps = {
  onPick: (rating: number) => void;
  /** What has gone wrong with storage. */
  problem?: string;
};

/** Asks for a starting level, before there's a rating (FLOW-01). */
export function Welcome({ onPick, problem }: WelcomeProps) {
  useEffect(() => {
    document.title = "Welcome · Spar";
  }, []);

  return (
    <div className="welcome">
      <Robot />
      <h2>Welcome</h2>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <p>How much chess have you played?</p>
      {STARTING_LEVELS.map(({ label, rating }) => (
        <button key={rating} type="button" onClick={() => onPick(rating)}>
          {label}
        </button>
      ))}
    </div>
  );
}
