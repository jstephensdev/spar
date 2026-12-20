# App flow

Milestones 2–5 · Prefix `FLOW`

The screens of Spar and how the player moves between them.

## Acceptance criteria
- **FLOW-01** Whenever there's no rating, every screen gives way to Welcome, which asks for a starting level ([RATING-01](rating.md)). Choosing one goes to Home. `[M5]`
- **FLOW-02** Home shows New game and Past games `[M4]`, and the current rating, saying if it's [still settling](rating.md) `[M5]`.
- **FLOW-03** New game starts a game straight away, at the chosen difficulty, with the player's color set by [RULES-01](game-rules.md). `[M2]`
- **FLOW-04** Settings lets the player choose the difficulty: "Warm-up: about your level", "Spar: a bit stronger than you" or "Challenge: much stronger than you". `[M5]`
- **FLOW-05** Until the player chooses a difficulty, it's Warm-up while the rating is still settling and Spar after that. A chosen difficulty stays until the player changes it. `[M5]`
- **FLOW-06** Play shows the board, the player's clock, the move list and a Resign button. `[M3]`
- **FLOW-07** Game over stays on Play, with the final board, clock and moves. It's headed "Game over" and shows the result, how the game ended, the rating change and the difficulty, with Replay and New game. The change reads like "Your rating: 1200 → 1362 (up 162)", with "down" or "(no change)", and says if the level is [still being found](rating.md). If the rating couldn't be saved, no change is shown. `[M5]`
- **FLOW-08** On Home and Game over, the current difficulty is shown next to New game. `[M5]`
- **FLOW-09** If a game is in progress when Spar launches or is reloaded, at any address, Home offers to resume or resign it. Resigning asks first, as in [RULES-08](game-rules.md), and counts as a loss. With no game to play, `/play` goes to Home. `[M4]`
- **FLOW-10** Choosing New game while a game is in progress first asks: Resume, Resign (which then starts the new game) or Cancel. `[M4]`
- **FLOW-11** Home links to Settings, where the player can export and import ([STORE-05 to STORE-07](storage.md), [STORE-16](storage.md)), with "Save a backup", "Restore a backup" and "Download for other chess apps". `[M4]`
- **FLOW-12** A difficulty changed during a game applies from the next game. `[M5]`
- **FLOW-13** Play has a Credits and licenses link. It opens, in a new tab so the game isn't lost, a page with links to the source of Spar and of the Stockfish.js version it ships, and the license texts and copyright notices of everything Spar ships. `[M2]`
- **FLOW-14** The move list shows the game's moves in numbered notation, such as "1. e4 e5 2. Nf3". Screens narrower than 600 CSS pixels show the latest move, and expand to the full list; wider screens show it all. Choosing a move does nothing until replay. `[M3]`
- **FLOW-15** Every screen but Home and Welcome has the Spar title linking to Home. Leaving Play, by the link or the Back button, stops the bot and saves the time left on the player's clock. `[M4]`

## Out of scope
Settings beyond difficulty, export and import; accounts.

## Notes
Routes: `/welcome`, `/` (Home), `/settings`, `/play` (including Game over), `/games`, `/games/:id` (Replay). Before milestone 5 there's no rating, so screens show only what exists so far.
