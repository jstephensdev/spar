# Clock

Milestone 3 · Prefix `CLOCK`

Each side has 15 minutes for the whole game (15+0). Running out of time follows the standard rules.

## Acceptance criteria
- **CLOCK-01** Each side starts with 15:00 and gets no increment.
- **CLOCK-02** Only the clock of the side to move runs. It stops when that side completes a move, and the other clock starts.
- **CLOCK-03** The bot's thinking time comes off the bot's clock.
- **CLOCK-04** The displayed time always matches the real time used, even if the page is slow or the display hasn't updated for a while.
- **CLOCK-05** When a side's time reaches zero, that side loses on time, even if it was winning on the board.
- **CLOCK-06** If a side's time reaches zero while the opponent has only a king, a king and bishop, or a king and knight, the game is a draw instead.
- **CLOCK-07** A move that ends the game, such as checkmate, counts only if it's completed before the mover's time reaches zero.
- **CLOCK-08** Under 30 seconds, the player's clock shows a warning icon and turns red.
- **CLOCK-09** While the page is hidden (another app or tab, a call, a locked screen), both clocks pause and the bot stops thinking. None of the hidden time is counted.
- **CLOCK-10** A game resumed after the app was closed has both clocks as they were when it was last saved.
- **CLOCK-11** After every move, the mover's remaining time is recorded with the move.

## Out of scope
Increments, other time controls, clock sounds.

## Notes
- Compute remaining time from timestamps (`performance.now()` at the start of each turn), never by counting down with `setInterval`. The display timer only re-renders.
- To pause, note when the page was hidden; when it's visible again, move the turn's start time forward by the length of the pause.
- The game is saved after every move, so time spent on an unfinished move before closing isn't counted.
- chess.js doesn't handle CLOCK-06, so Spar checks it. The strict FIDE rule is broader, but these cases cover what happens in practice.
- Recorded times go into the PGN as `[%clk h:mm:ss]` comments, which replay reads.
