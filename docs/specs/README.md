# Specs

Each spec describes one feature as numbered acceptance criteria: behavior a user or a test can observe. Notes at the end of a spec are guidance for building it, not part of the contract.

| Spec | Prefix | Milestone |
|---|---|---|
| [Board](board.md) | `BOARD` | 1 |
| [Game rules](game-rules.md) | `RULES` | 2–3 |
| [Adaptive bot](adaptive-bot.md) | `BOT` | 2, 5 |
| [Clock](clock.md) | `CLOCK` | 3 |
| [Storage](storage.md) | `STORE` | 4 |
| [Replay](replay.md) | `REPLAY` | 4 |
| [PWA](pwa.md) | `PWA` | 4 |
| [Rating](rating.md) | `RATING` | 5 |
| [App flow](app-flow.md) | `FLOW` | 2–5 |
| [Standards](../standards.md) | `A11Y`, `RESP` | all |

Version 1 was built in six milestones: 1 board, 2 bot opponent, 3 clock and game endings, 4 save and replay, 5 adaptive bot, 6 polish and deploy.

## Conventions

- **IDs** like `CLOCK-05` are permanent: never renumber or reuse one. New criteria take the next number.
- **Tags:** `[M5]` gives a criterion's milestone when a spec spans several. `[manual]` means it's checked by hand, not by an automated test. _(proposed)_ means the detail hasn't been decided yet.
- **Tests** start their names with the IDs they cover:
  ```ts
  test("CLOCK-05: running out of time loses the game", () => { … });
  ```
- **When behavior changes,** update the spec in the same pull request.
