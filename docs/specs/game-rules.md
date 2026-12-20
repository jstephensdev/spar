# Game rules

Milestones 2–3 · Prefix `RULES`

How a game starts and every way it can end, apart from the clock (see [Clock](clock.md)).

## Acceptance criteria
- **RULES-01** The player and the bot take turns being White: each new game gives the player the other color from their previous game. The first game's color is random. The player doesn't choose. `[M2]` From milestone 4 the previous game is the newest saved one, so the color is remembered after Spar is closed.
- **RULES-02** White moves first. `[M2]`
- **RULES-03** Checkmate ends the game as a win for the side that delivered it. `[M2]`
- **RULES-04** Stalemate ends the game as a draw. `[M2]`
- **RULES-05** Threefold repetition ends the game as a draw automatically. `[M2]`
- **RULES-06** The fifty-move rule ends the game as a draw automatically. `[M2]`
- **RULES-07** Insufficient material on both sides ends the game as a draw. `[M2]`
- **RULES-08** The player can resign at any point. Resigning asks "Resign this game?", with "Keep playing" (focused first) and "Resign", on either side's turn. The player's clock keeps running while it asks. Confirming ends the game as a win for the bot. It isn't offered once the bot has stopped working, as that game has no result. `[M3]`
- **RULES-09** The bot never resigns, and never offers or accepts a draw. `[M2]`
- **RULES-10** The bot's moves are checked by chess.js before they're played, and an illegal move is never played. If Stockfish suggests one, the bot asks again, and if that fails too it plays a legal move. The player sees nothing; it's noted in the browser console. `[M2]`
- **RULES-11** Every finished game has exactly one outcome: a win (with the winner and reason: checkmate, timeout or resignation) or a draw (with the reason). The PGN result (`1-0`, `0-1`, `1/2-1/2`) is derived from it. `[M3]`
- **RULES-12** Once a game is finished, no more moves can be made and the clock stops. `[M3]`
- **RULES-13** When a game ends, a short message says who won, or why it is a draw, with a New game button. Screen readers hear the same. The Game over screen ([FLOW-07](app-flow.md)) replaces it in milestone 5. `[M2]`
- **RULES-14** Each new game tells screen readers which color the player has, such as "New game. You play Black." `[M2]` A resumed game is announced as "Game resumed. You play Black." `[M4]`

## Out of scope
Takebacks, draw offers, premoves, variants such as Chess960.

## Notes
- chess.js is the single source of truth for game state, legal moves and game endings.
- One `Outcome` type makes impossible combinations, such as a `1-0` result ended by stalemate, unrepresentable:

  ```ts
  type Color = "w" | "b";

  type Outcome =
    | { kind: "win";  winner: Color; reason: "checkmate" | "timeout" | "resignation" }
    | { kind: "draw"; reason: "stalemate" | "threefold" | "fifty-move" | "insufficient-material" };
  ```

- Game states:

  ```
  setup ──start──▶ playing ──(mate | stalemate | draw rule | timeout | resign)──▶ finished
                      ├── (app hidden) ──▶ paused ──(visible again)──▶ playing
                      └── (app closed) ──▶ saved ──resume──▶ playing
  ```
