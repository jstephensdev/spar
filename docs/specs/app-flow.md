# App flow

Milestones 2–5 · Prefix `FLOW`

The screens of Spar and how the player moves between them.

## Acceptance criteria
- **FLOW-01** On first launch only, a Welcome screen asks for a starting level ([RATING-01](rating.md)). `[M5]`
- **FLOW-02** Home shows the current rating (marked provisional while it settles), New game and Past games. `[M5]`
- **FLOW-03** New game lets the player choose a color and start. `[M2]`
- **FLOW-04** New game lets the player choose Warm-up, Spar or Challenge, each with a short description, such as "Spar: a bit stronger than you". `[M5]`
- **FLOW-05** The mode defaults to Spar, or to Warm-up while the rating is provisional. `[M5]`
- **FLOW-06** Play shows the board, both clocks, the move list and a Resign button. `[M3]`
- **FLOW-07** Game over shows the result, how the game ended and the rating change, with Review game and Play again. `[M5]`
- **FLOW-08** Play again keeps the previous game's mode and color choice _(proposed)_. `[M5]`
- **FLOW-09** If a game is in progress when Spar launches, the player can resume it or resign it, which counts as a loss _(proposed)_. `[M4]`
- **FLOW-10** Starting a new game while one is in progress first offers to resume or resign it _(proposed)_. `[M4]`

## Out of scope
A settings screen; accounts.

## Notes
Routes: `/welcome`, `/` (Home), `/new`, `/play` (including Game over), `/games`, `/games/:id` (Replay). Before milestone 5 there's no rating, so screens show only what exists so far.
