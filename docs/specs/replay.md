# Replay

Milestone 4 · Prefix `REPLAY`

Browse past games and step through any of them, with the clocks as they stood at each move.

## Acceptance criteria
- **REPLAY-01** Past games lists every stored finished game ([STORE-12](storage.md)), newest first, with the date, result, how it ended, the player's color and number of full moves, and with its difficulty and both ratings, yours from before the game and the bot's: "Spar · You 1200, bot 1275". Replay itself doesn't add them.
- **REPLAY-02** With no finished games, Past games shows a short message and a New game button.
- **REPLAY-03** Opening a game shows it at the starting position with the full move list.
- **REPLAY-04** Buttons and the ← and → keys step one move; buttons and the Home and End keys jump to the start and end. The keys do nothing while the board or a text box has focus, or with a modifier key held.
- **REPLAY-05** Selecting a move in the list jumps to the position after it.
- **REPLAY-06** At every position, the player's clock shows the time recorded at that point: 15:00 before their first move, and 0:00 at the last position of a game lost on time.
- **REPLAY-07** The move that led to the shown position is highlighted on the board and in the list. A collapsed list shows that move.
- **REPLAY-08** The board is shown from the player's side, and no moves can be made on it.
- **REPLAY-09** The game's result and how it ended are shown.
- **REPLAY-10** A Replay button on [Game over](app-flow.md) opens that game's replay.
- **REPLAY-11** Each step is announced: the move that led to the shown position, as during play, or "Start of the game."
- **REPLAY-12** A Play button steps through the game at one move a second, and reads Pause while it does. It stops at the end. Stepping by hand pauses it. At the end, Play starts again from the beginning.
- **REPLAY-13** At an address for a game that isn't stored, or isn't finished, a message says so, with a link to Past games.

## Out of scope
Engine analysis, exploring alternative moves, deleting games by hand.

## Notes
Positions are rebuilt from the stored PGN with chess.js, and clock times come from its `[%clk]` comments. Replay never loads Stockfish.
