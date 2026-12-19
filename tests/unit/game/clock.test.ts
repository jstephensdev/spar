import { describe, expect, test } from "vitest";
import {
  clockWarning,
  endTurn,
  formatTime,
  isLow,
  newClock,
  pause,
  resume,
  startTurn,
  timeLeft,
  type Clock,
} from "../../../src/game/clock";

// Times are in milliseconds, and "now" is passed in, so no test has to wait.
const FIFTEEN_MINUTES = 15 * 60_000;

/** A clock whose free first move has been made. */
const afterFirstMove = (): Clock => endTurn(startTurn(newClock(), 0), 0);

test("CLOCK-01: the clock starts at 15:00", () => {
  expect(timeLeft(newClock(), 0)).toBe(FIFTEEN_MINUTES);
});

test("CLOCK-01: a move adds no time", () => {
  const clock = endTurn(startTurn(afterFirstMove(), 1_000), 6_000);

  expect(timeLeft(clock, 6_000)).toBe(FIFTEEN_MINUTES - 5_000);
});

test("CLOCK-02: the clock doesn't run during the first move", () => {
  const clock = startTurn(newClock(), 0);

  expect(timeLeft(clock, 60_000)).toBe(FIFTEEN_MINUTES);
  expect(timeLeft(endTurn(clock, 60_000), 60_000)).toBe(FIFTEEN_MINUTES);
});

test("CLOCK-02: from the second turn, the clock runs on the player's turn", () => {
  const clock = startTurn(afterFirstMove(), 1_000);

  expect(timeLeft(clock, 4_000)).toBe(FIFTEEN_MINUTES - 3_000);
});

test("CLOCK-02: the clock stands still between the player's turns", () => {
  const clock = endTurn(startTurn(afterFirstMove(), 1_000), 4_000);

  expect(timeLeft(clock, 90_000)).toBe(FIFTEEN_MINUTES - 3_000);
});

test("CLOCK-02: time used adds up over turns", () => {
  const first = endTurn(startTurn(afterFirstMove(), 1_000), 4_000);
  const second = endTurn(startTurn(first, 10_000), 12_000);

  expect(timeLeft(second, 20_000)).toBe(FIFTEEN_MINUTES - 5_000);
});

test("CLOCK-04: time left is right however long it was since the last look", () => {
  const clock = startTurn(afterFirstMove(), 0);

  expect(timeLeft(clock, 10 * 60_000)).toBe(5 * 60_000);
});

test("CLOCK-04: time left stops at zero", () => {
  const clock = startTurn(afterFirstMove(), 0);

  expect(timeLeft(clock, 20 * 60_000)).toBe(0);
});

test("CLOCK-04: starting a turn that's already running gives no time back", () => {
  const clock = startTurn(startTurn(afterFirstMove(), 0), 5_000);

  expect(timeLeft(clock, 8_000)).toBe(FIFTEEN_MINUTES - 8_000);
});

test.each([
  [FIFTEEN_MINUTES, "15:00"],
  [899_001, "15:00"],
  [899_000, "14:59"],
  [60_000, "1:00"],
  [500, "0:01"],
  [0, "0:00"],
])("CLOCK-04: %d ms left is shown as %s, rounding up", (left, shown) => {
  expect(formatTime(left)).toBe(shown);
});

test.each([
  [300_001, ""],
  [300_000, "5 minutes left on your clock."],
  [60_001, "5 minutes left on your clock."],
  [60_000, "1 minute left on your clock."],
  [30_000, "30 seconds left on your clock."],
  [10_000, "10 seconds left on your clock."],
  [1, "10 seconds left on your clock."],
  [0, ""],
])("A11Y-11: with %d ms left, the warning is “%s”", (left, warning) => {
  expect(clockWarning(left)).toBe(warning);
});

test.each([
  [30_000, false],
  [29_999, true],
  [0, true],
])("CLOCK-08: with %d ms left, low is %s", (left, low) => {
  expect(isLow(left)).toBe(low);
});

describe("pausing", () => {
  const running = () => startTurn(afterFirstMove(), 0);

  test("CLOCK-09: a paused clock stands still", () => {
    expect(timeLeft(pause(running(), 2_000), 60_000)).toBe(FIFTEEN_MINUTES - 2_000);
  });

  test("CLOCK-09: after resuming, the paused time isn't counted", () => {
    const clock = resume(pause(running(), 2_000), 60_000);

    expect(timeLeft(clock, 61_000)).toBe(FIFTEEN_MINUTES - 3_000);
  });

  test("CLOCK-09: pausing again keeps the first pause", () => {
    const clock = resume(pause(pause(running(), 2_000), 30_000), 60_000);

    expect(timeLeft(clock, 60_000)).toBe(FIFTEEN_MINUTES - 2_000);
  });

  test("CLOCK-09: pausing and resuming between turns doesn't start the clock", () => {
    const clock = resume(pause(afterFirstMove(), 1_000), 5_000);

    expect(timeLeft(clock, 60_000)).toBe(FIFTEEN_MINUTES);
  });
});
