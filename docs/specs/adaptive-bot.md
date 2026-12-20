# Adaptive bot

Milestones 2 and 5 · Prefix `BOT`

The bot plays at a strength set from the player's rating and chosen mode, usually a little above the player, at a believable human pace.

## Acceptance criteria
- **BOT-01** The board, clocks and controls stay responsive while the bot is thinking. `[M2]`
- **BOT-02** The bot never moves instantly: every move takes at least 500 ms. `[M2]`
- **BOT-03** When the bot has only one legal move, it plays it after the minimum time. `[M2]`
- **BOT-05** The bot's target rating is the player's rating plus the mode's offset: Warm-up +0, Spar +75, Challenge +175. `[M5]`
- **BOT-06** The target rating is kept between 400 and 2800. `[M5]`
- **BOT-07** Given the same seed, moves so far and engine output, the bot chooses the same move. `[M5]`
- **BOT-08** Each game stores the bot's seed, policy ID (with version), target rating, rating and rating deviation (RD). `[M5]`
- **BOT-09** Lower targets produce weaker play: in calibration runs, the bot's average loss per move rises as the target falls. `[M5]` `[manual]`
- **BOT-10** The bot's target rating is what's stored as its rating and used in rating updates, as calibration matched its settings to ratings. Where a level measures differently, see the known issue below. `[M5]` `[manual]`
- **BOT-11** A generic robot picture, labelled "Bot", sits above the board as the opponent. It looks happy, and its eyes blink now and then, which stops when the system's reduced-motion setting is on ([A11Y-16](../standards.md)). It doesn't otherwise move or react. `[M2]` `[M6]`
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

  The settings are a table of 13 steps, weakest first, each recorded with the rating it measured in calibration. A target gets the settings that measured it, as nearly as blending the two nearest steps allows (see the known issue below).
- **Seeds:** each move's random choices come from the game's seed and the move number, so a resumed game behaves the same.
- **Timing:** the bot has no clock, and is seen to think for one second per move.
- **Ratings:** `botTargetRating` is what was asked for; `botRating` is the strength the bot is meant to have. It's set equal to the target, on the assumption that the settings were matched to measured ratings. At 2200 that doesn't hold (see the known issue below).
- **Accuracy:** ratings are on the scale of Stockfish's limited strength, not a human rating list. Above about 2200 they're rough: Stockfish's own levels stop agreeing with each other.
- **Known issue, the 2200 level:** in the full calibration (150 games a pairing) it measured 2352, about 150 too strong, while every other level was within 100 of its name. Depth and candidates are whole numbers, so they're rounded, and 2200 falls 62% of the way between two steps 368 points apart. It rounds up to the stronger step's depth and candidates, and plays almost as 2400 does (depth 8, 4 candidates, temperature 41 against 33). So `BOT-09` fails at that pair: both lose 34 centipawns a move. The game still stores 2200 as the bot's rating, so a player facing it is rated as if against a weaker opponent, which gives slightly too little credit for a win and takes slightly too little for a loss. That only happens to players aiming at 2200, roughly those rated 2025 to 2200. Kept as it is for now. A possible fix is to blend in two stages, keeping the lower step's depth and candidates for the first half and easing temperature and random chance toward the upper step's, then switching depth and candidates and starting those two again from the lower step's. It would change every level's settings, so it needs a full calibration.
- **Calibration** (`scripts/calibration/`), run by hand, and again only when the way the bot chooses moves, its settings or Stockfish change:
  - A bot at every 200 points, from 400 to 2800, plays its neighbors and the levels two apart. Levels from 1400 up also play Stockfish limited to the same rating (`UCI_Elo`). All ratings are fitted together, with Stockfish's held fixed.
  - Stockfish gets 3 seconds a move, as its limited strength needs time to play as named, and so plays 50 games a level where bots play 150. The summary shows whether its levels agree with each other.
  - For `BOT-09`, every level moves in the same positions, and a full-strength search scores what each move gives away.
  - A game still going after 300 moves, counting both players', is scored as a draw. A stopped run carries on where it left off.
  - In real play, compare the player's actual score with the expected score per mode (about 50%, 40% and 27%).
