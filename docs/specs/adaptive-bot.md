# Adaptive bot

Milestones 2 and 5 · Prefix `BOT`

The bot plays at a strength set from the player's rating and chosen mode, usually a little above the player, at a believable human pace. In milestone 2 it plays at full strength; milestone 5 adds the adaptation.

## Acceptance criteria
- **BOT-01** The board, clocks and controls stay responsive while the bot is thinking. `[M2]`
- **BOT-02** The bot never moves instantly: every move takes at least 500 ms. `[M2]`
- **BOT-03** When the bot has only one legal move, it plays it after the minimum time. `[M2]`
- **BOT-05** The bot's target rating is the player's rating plus the mode's offset: Warm-up +0, Spar +75, Challenge +175. `[M5]`
- **BOT-06** The target rating is kept between 400 and 2800. `[M5]`
- **BOT-07** Given the same seed, moves so far and engine output, the bot chooses the same move. `[M5]`
- **BOT-08** Each game stores the bot's seed, policy ID (with version), target rating, measured rating and rating deviation (RD). `[M5]`
- **BOT-09** Lower targets produce weaker play: in calibration runs, the bot's average loss per move rises as the target falls. `[M5]` `[manual]`
- **BOT-10** The bot's measured strength from calibration is what's stored as its rating and used in rating updates. `[M5]` `[manual]`
- **BOT-11** A generic robot picture, labelled "Bot", sits above the board as the opponent. It doesn't move or react. `[M2]`
- **BOT-12** If the engine fails, or gives no answer within 10 seconds of its thinking time, a message says the bot has stopped working, and screen readers announce it. No move is made for the bot. `[M2]` The saved game is deleted. `[M4]`

## Out of scope
Maia, opening books, automatic difficulty selection, the bot resigning or offering draws.

## Notes
- Every move-selection strategy sits behind one interface, so strategies can be swapped and compared:

  ```ts
  interface BotPolicy {
    readonly id: string;            // e.g. "multipv-softmax@1"
    chooseMove(input: {
      moves: string[];     // the game so far, such as "e2e4", so repetitions are seen
      targetRating: number;
      rng: () => number;            // seeded
    }): Promise<{ move: string; thinkMs: number }>;
  }
  ```

- **Weakening:** one method at every level, rather than Stockfish's `UCI_Elo`, which only goes down to about 1320:
  1. Ask for the best *N* moves (MultiPV) at a limited depth.
  2. Pick among them with a softmax over evaluations, with a temperature that rises at lower ratings.
  3. Sometimes play any legal move instead, more often at lower ratings.
  4. Scale search depth with the target.

  The settings are a table every 200 points from 400 to 2800, with values in between blended.
- **Seeds:** each move's random choices come from the game's seed and the move number, so a resumed game behaves the same.
- **Timing:** the bot has no clock, and Stockfish thinks for one second per move.
- **Ratings:** `botTargetRating` is what was asked for; `botRating` is measured strength. They're equal until calibration.
- **Calibration:** run bot-vs-bot games and games against fixed Stockfish levels. In real play, compare the player's actual score with the expected score per mode (about 50%, 40% and 27%).
