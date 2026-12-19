import { useSyncExternalStore } from "react";
import { formatTime, timeLeft, type Clock } from "../game/clock";

// Only redraws the clock. The time itself comes from timestamps (CLOCK-04).
function everyTenth(redraw: () => void) {
  const timer = setInterval(redraw, 100);
  return () => clearInterval(timer);
}

export function PlayerClock({ clock }: { clock: Clock }) {
  // React redraws only when the text changes.
  const time = useSyncExternalStore(everyTenth, () =>
    formatTime(timeLeft(clock, performance.now())),
  );

  return (
    <p className="player-clock">
      Your clock <span role="timer">{time}</span>
    </p>
  );
}
