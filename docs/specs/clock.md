# Clock

Milestone 3 · Prefix `CLOCK`

The player has 15 minutes for the whole game (15+0). The bot has no clock. Running out of time is always a loss.

## Acceptance criteria
- **CLOCK-01** The player's clock starts with 15:00 and gets no increment.
- **CLOCK-02** The clock doesn't run during the player's first move. After that it runs only on the player's turn, and stops when the player completes a move.
- **CLOCK-04** The displayed time always matches the real time used, even if the page is slow or the display hasn't updated for a while. It's shown as minutes and whole seconds, rounded up.
- **CLOCK-05** When the player's time reaches zero, the player loses on time, even if they were winning on the board, and even if the bot couldn't have checkmated.
- **CLOCK-07** A move that ends the game, such as checkmate, counts only if it's completed before the player's time reaches zero.
- **CLOCK-08** Under 30 seconds, the player's clock shows a warning icon and turns red.
- **CLOCK-09** While the page is hidden (another app or tab, a call, a locked screen), the clock pauses and the bot stops thinking. None of the hidden time is counted.
- **CLOCK-10** A game resumed after the app was closed has the clock as it was when it was last saved. `[M4]`
- **CLOCK-11** After each of the player's moves, the time left is recorded with the move.

## Out of scope
Increments, other time controls, clock sounds.

## Notes
- Compute remaining time from timestamps (`performance.now()` at the start of each turn), never by counting down with `setInterval`. The display timer only re-renders.
- To pause, note when the page was hidden; when it's visible again, move the turn's start time forward by the length of the pause.
- The game is saved after every move, so time spent on an unfinished move before closing isn't counted.
- Recorded times go into the PGN as `[%clk h:mm:ss]` comments, which replay reads.
