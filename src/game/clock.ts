/** 15 minutes, in milliseconds, with no increment (CLOCK-01). */
const START_MS = 15 * 60_000;

/**
 * The player's clock (the bot has none). It's never counted down: the time left
 * is worked out from timestamps when it's asked for (CLOCK-04). Times are
 * milliseconds from `performance.now()`, passed in so tests can choose them.
 */
export type Clock = {
  /** Time left when the current turn started, or when the last one ended. */
  leftMs: number;
  /** The first move is free, so the clock only runs once it's made (CLOCK-02). */
  moved: boolean;
  /** When the running turn started, if the clock is running. */
  since?: number;
  /** When the running clock was paused, if it is. */
  pausedAt?: number;
};

export function newClock(): Clock {
  return { leftMs: START_MS, moved: false };
}

export function timeLeft(clock: Clock, now: number): number {
  if (clock.since === undefined) return clock.leftMs;
  return Math.max(0, clock.leftMs - ((clock.pausedAt ?? now) - clock.since));
}

/** The player's turn begins. */
export function startTurn(clock: Clock, now: number): Clock {
  if (!clock.moved || clock.since !== undefined) return clock;
  return { ...clock, since: now };
}

/** The player has moved. */
export function endTurn(clock: Clock, now: number): Clock {
  return { leftMs: timeLeft(clock, now), moved: true };
}

export function pause(clock: Clock, now: number): Clock {
  if (clock.since === undefined || clock.pausedAt !== undefined) return clock;
  return { ...clock, pausedAt: now };
}

/** Carries on, with the turn's start moved forward by the length of the pause. */
export function resume(clock: Clock, now: number): Clock {
  const { since, pausedAt, ...rest } = clock;
  if (since === undefined || pausedAt === undefined) return clock;
  return { ...rest, since: since + (now - pausedAt) };
}

/** Minutes and whole seconds, rounded up, such as "14:32". */
export function formatTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Under 30 seconds, the clock looks different (CLOCK-08). */
export function isLow(ms: number): boolean {
  return ms < 30_000;
}

// Shortest first, so the first one reached is the latest (A11Y-11).
const WARNINGS = [
  [10_000, "10 seconds"],
  [30_000, "30 seconds"],
  [60_000, "1 minute"],
  [5 * 60_000, "5 minutes"],
] as const;

/** What to tell screen readers with this much time left, or "" for nothing. */
export function clockWarning(ms: number): string {
  const reached = WARNINGS.find(([mark]) => ms <= mark);
  // At zero the end of the game is announced instead.
  return reached && ms > 0 ? `${reached[1]} left on your clock.` : "";
}
