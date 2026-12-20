import { useSyncExternalStore } from "react";
import { clockWarning, formatTime, isLow, timeLeft, type Clock } from "../game/clock";

// Only redraws the clock. The time itself comes from timestamps (CLOCK-04).
function everyTenth(redraw: () => void) {
  const timer = setInterval(redraw, 100);
  return () => clearInterval(timer);
}

type PlayerClockProps = {
  clock: Clock;
  /** In replay, where the time is history and needs no warning. */
  silent?: boolean;
};

export function PlayerClock({ clock, silent }: PlayerClockProps) {
  // React redraws only when one of these changes.
  const left = () => timeLeft(clock, performance.now());
  const time = useSyncExternalStore(everyTenth, () => formatTime(left()));
  const low = useSyncExternalStore(everyTenth, () => isLow(left()));
  const warning = useSyncExternalStore(everyTenth, () => clockWarning(left()));

  return (
    <>
      <p className="player-clock" data-low={low || undefined}>
        Your clock {low && <WarningIcon />}
        <span role="timer">{time}</span>
      </p>
      {/* Its text changes only at each mark, so it's read out once (A11Y-11). */}
      {!silent && (
        <p className="visually-hidden" aria-live="polite" data-testid="clock-warning">
          {warning}
        </p>
      )}
    </>
  );
}

// A shape as well as the color, so color isn't the only signal (A11Y-14).
function WarningIcon() {
  return (
    <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true">
      <path d="M8 1 16 15H0Z" fill="currentColor" />
      <path d="M7 6h2v5H7zm0 6h2v2H7z" fill="#fff" />
    </svg>
  );
}
