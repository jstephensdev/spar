# Milestone 5 plan

Agreed on 2026-12-19. This is a temporary document: the last step deletes it. Where it disagrees with a spec, follow this and update the spec in the same change.

## Decisions

**Welcome and rating**
- Welcome is its own screen, shown before any other whenever there's no rating. It asks for a starting level in words, with no numbers and no "Restore a backup".
- A rating that's still settling reads "Rating: 1200 · still finding your level", on screen and to screen readers. There's no question mark and no "provisional". The extra words go once it settles (RD 110 or less).
- After a game: "Your rating: 1200 → 1362 (up 162)", or "down", or "(no change)".
- Ratings are shown as whole numbers and never go below 100.
- RD grows by each full 24 hours since the last game. Home shows the rating with that growth.

**Difficulty**
- The word on screen is "Difficulty":
  - Warm-up: about your level
  - Spar: a bit stronger than you
  - Challenge: much stronger than you
- Until one is chosen, it's Warm-up while the rating is settling and Spar after.
- A game keeps the difficulty and ratings it started with.

**Game over**
- It stays on Play, with the final board visible. The panel shows the result, how it ended, the rating change, the difficulty, New game and Replay.

**Rating a game**
- The new rating is worked out from the ratings stored on the game when it started.
- The finished game and the new rating are saved together, once. A second tab can't count a game twice.
- If saving fails, the message says so and the rating stays as it was.
- If storage can't be used at all, the rating lasts for that visit.
- If the bot fails, the game is deleted and the rating doesn't change.

**Past games**
- Each game also shows its difficulty and both ratings, yours from before the game: "Spar · You 1200, bot 1275". Replay itself doesn't add them.

**Backups**
- A backup includes your rating and chosen difficulty. Restoring one replaces yours, even if the backup is older.
- Backups become version 2. Version 1 backups are no longer accepted.

**Games from testing**
- No code handles them, and no code deletes them. Before trying step 5, the owner clears the site's data in the browser (and in the installed app, if any).

**The bot**
- One method at every level from 400 to 2800. For each move Stockfish lists its best few moves at a limited depth; the bot picks one by weighted chance, and sometimes plays any legal move instead.
- Lower levels search less deeply, choose less carefully and play random moves more often. The settings are a table every 200 points, with values in between blended.
- Each game has a seed. A move's random choices come from the seed and the move number, so a resumed game behaves the same.
- Stockfish is given the game's moves, not only the position, so it can see repetitions coming.
- The bot still takes about a second per move.
- Until calibration, the bot's rating is its target and its RD is 150.

## Calibration

- Bot levels play their neighbours, and the levels two apart. Levels from 1400 up also play Stockfish's own limited strength (it starts at 1320). All the ratings are then fitted together, with Stockfish's levels held fixed.
- `BOT-09`: every level chooses a move in the same set of positions, and a full-strength search scores what each move gives away.
- About 4,500 games, 8 at a time: an estimated 1–2 hours. A rough tuning run takes about 10 minutes. The estimate comes from timed searches in Docker, not from a full run.
- If the weakest levels mostly draw, their ratings will be rough.
- By hand: read the results (`BOT-09`, `BOT-10`), play a few games at different levels, and check that moves arrive promptly on a phone.

## Packages

None new. If running the calibration script with the installed tools doesn't work, ask before adding one.

## Temporary things

- This plan.
- Steps 4 to 7 use a first-guess strength table. Step 8 replaces its values with calibrated ones.

## Steps

Each is test-first, on its own branch from `main`, and ends with all tests passing. The end-to-end tests grow with the steps.

1. **Rating maths.** Glicko-2, breaks between games, the lower limit and "still settling". Update the milestone in CLAUDE.md. Nothing on screen. (`RATING-02`, `04`, `05`, `09`)
2. **Keeping the rating.** Store the profile; save a finished game and the rating together, once. Nothing on screen. (`STORE-02`, `09`)
3. **Welcome and Home.** Ask the starting level and show the rating. End-to-end tests pick a level first. (`RATING-01`, `06`; `FLOW-01`, `02`)
4. **A weaker bot.** The new way of choosing moves, tested against a stand-in engine. The game still uses full strength. (`BOT-07`)
5. **Rated games.** Games use the weaker bot at the right strength, are saved with their ratings, and change your rating, including when resigned from Home. (`BOT-05`, `06`, `08`; `RATING-03`, `07`, `08`; `FLOW-05`)
6. **Difficulty and Game over.** The choice in Settings, the difficulty beside New game, and the Game over panel. (`FLOW-04`, `07`, `08`, `12`; `REPLAY-10`; `A11Y-10`, `12`)
7. **Past games and backups.** Difficulty and ratings in the list; the rating in backups. (`REPLAY-01`; `STORE-05`, `06`, `16`, `17`)
8. **Calibration.** A script to run the matches (its maths tested), tuning, the measured ratings in the strength table, and bot RD 50. (`BOT-09`, `10`; `RATING-07`)
9. **Finish.** A full game from Welcome to Replay, end to end; README; the manual checks (`A11Y-18`, `19`; `RESP-10`). Delete this plan.

## Spec changes

Make each with the step it affects. IDs are never reused.

| Step | Spec | Change |
|---|---|---|
| 1 | [Rating](specs/rating.md) | `RATING-05`: a day is 24 hours. Add `RATING-09`: a rating is a whole number on screen and never below 100 |
| 2 | [Storage](specs/storage.md) | `STORE-02`: the game and new rating are saved together, once. Notes: the new repository method |
| 3 | Rating, [App flow](specs/app-flow.md) | `RATING-06` and `FLOW-02`: "still finding your level" replaces "?" and "provisional". `RATING-01`: no numbers shown. `FLOW-01`: whenever there's no rating |
| 4 | [Adaptive bot](specs/adaptive-bot.md) | Notes: the interface takes the moves, one method at every level |
| 5 | Adaptive bot, Storage | Intro and notes: milestone 5 behaviour. Data model: the rating fields are required |
| 6 | App flow, [Game rules](specs/game-rules.md) | `FLOW-04`: the three descriptions. `FLOW-07`: stays on Play with the board; the rating change wording. `RULES-13`: the Game over panel replaces the short message. `REPLAY-10`: the button is on Game over |
| 7 | [Replay](specs/replay.md), Storage | `REPLAY-01`: what "both ratings" means. `STORE-06`: the result mentions the rating. `STORE-16`: version 2 only. Add `STORE-17`: restoring replaces the rating and difficulty |
| 8 | Adaptive bot, [Engineering](engineering.md), CLAUDE.md | How to calibrate, the command, and what the ratings mean |
| 9 | [Design](../DESIGN.md), README, CLAUDE.md | Milestone 5 done; remove the open question about proposed criteria |
