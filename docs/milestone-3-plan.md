# Milestone 3 plan

Agreed on 2026-12-19. This is a temporary document: the last step deletes it. Where it disagrees with a spec, follow this and update the spec in the same change.

## Decisions

- There is one clock, the player's: 15:00, no increment. The bot has no clock.
- It starts with the player's first move, then runs only on the player's turn.
- Running out of time is always a loss, even if the bot couldn't have checkmated.
- The bot keeps thinking for 1 second per move.
- If the engine fails, the clock stops and there is no result.
- Resigning asks "Resign this game?", with "Keep playing" (focused first) and "Resign". It works on either turn, and the clock keeps running if it's the player's.
- The move list uses numbered notation. Phones show the latest move and expand to the full list; wide screens show it all. Selecting a move does nothing until replay.
- On short screens, the board and clock are always in view, and the board stays large. The move list, Resign and the move box may need scrolling.
- Time is shown as minutes and whole seconds, rounded up.
- Screen readers hear the clock warnings, and can read the clock's label at any time. No keyboard shortcut.
- No wake lock in this milestone, and no "⋯" button.

## Steps

Each is test-first and ends with all tests passing.

1. Timeout and resignation endings, PGN result and messages (`RULES-11`, `CLOCK-05`)
2. Clock logic in `src/game/clock.ts`, worked out from timestamps, with pause and resume (`CLOCK-01`, `02`, `04`)
3. The clock on screen, recording the time left after each of the player's moves (`CLOCK-01`, `02`, `04`, `11`; `FLOW-06`)
4. Running out: the game ends, it's announced and any promotion picker closes (`CLOCK-05`, `07`; `RULES-12`; `A11Y-10`)
5. Under 30 seconds: icon and red, plus spoken warnings (`CLOCK-08`; `A11Y-11`, `14`)
6. Resign with confirmation (`RULES-08`, `12`; `A11Y-03`)
7. Pause while the page is hidden (`CLOCK-09`)
8. Move list (`FLOW-06`)
9. Layout (`RESP-02` to `04`). The end-to-end "nothing needs scrolling" test changes with the spec. Delete this plan.

## Spec changes

Make each with the step it affects. IDs are never reused.

- [Clock](specs/clock.md): one clock throughout; remove `CLOCK-03` and `CLOCK-06`; tag `CLOCK-10` `[M4]`.
- [Game rules](specs/game-rules.md): drop the draw for timeout against insufficient material; `RULES-08` says what the clock does during the confirmation; `RULES-12` stops one clock.
- [Adaptive bot](specs/adaptive-bot.md): remove `BOT-04`, and the bot's clock and timing from the notes.
- [App flow](specs/app-flow.md): `FLOW-06` has one clock; add `FLOW-14` `[M3]` for the move list.
- [Replay](specs/replay.md): `REPLAY-06` shows the player's clock only.
- [Standards](standards.md): `A11Y-11` names the player's clock; `RESP-02` to `04` describe the new layout, without "⋯"; `RESP-09` moves to milestone 6.
- [Design](../DESIGN.md): the goal, the time control and timeout decisions, and milestone 3.

New messages: "Bot wins on time." and "You resigned. Bot wins."
