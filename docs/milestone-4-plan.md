# Milestone 4 plan

Agreed on 2026-12-19. This is a temporary document: the last step deletes it. Where it disagrees with a spec, follow this and update the spec in the same change.

## Decisions

**Screens**
- Home has New game, Past games and Settings. Ratings join it in milestone 5.
- Play has a Home link. Leaving Play, by the link or Back, pauses and saves the clock.
- Opening or reloading Spar with an unfinished game shows Home, with Resume and Resign. New game offers the same two, or cancel. `/play` with no game goes to Home.

**Saving**
- A game is saved from your first move. Before that, leaving discards it. Resigning is always recorded as a loss.
- The next color is the opposite of your newest saved game's.
- If the bot fails, the game is deleted.
- A second unfinished game, or reopening a finished one, is refused with a message (two tabs).
- If saving fails, a message says so and the game carries on.
- Nothing about ratings or mode is saved until milestone 5, so games from this milestone never get them.
- The saved game keeps the exact time left. The PGN rounds up to whole seconds.

**Past games and replay**
- Past games shows the date, result, how it ended, your color and the number of full moves. With none, it shows a message and New game.
- Replay moves the pieces one step at a time, and reads each move aloud.
- ← → Home and End step through the game, except while the board or a text field has focus.
- A game lost on time shows 0:00 at its last position.
- The end-of-game message gets a Replay button.

**Export, import and the limit**
- Export has finished games only. PGN export is one file of all of them, from Settings.
- A damaged or foreign file imports nothing, and says why.
- At 1,000 games, New game offers Export, Continue or Cancel each time. Export leaves the choice open.
- An import past 1,000 keeps the newest, after the same choices, and says how many weren't kept.
- No deleting games by hand.

**Install and offline**
- The install suggestion can be dismissed for good.
- The update prompt is hidden while a game is unfinished.
- The icon is the robot in front of a chessboard, drawn as SVG, with PNG copies (iPhones need them).
- `netlify.toml` is added. You decide whether to deploy a preview.

## Packages (approved)

| Package | Step | Note |
|---|---|---|
| `fake-indexeddb` 6.2.9 | 1 | Tests only |
| `react-router` 8.5.5 | 2 | Adds its license to the credits page |
| `vite-plugin-pwa` 2.0.0, with `workbox-build` and `workbox-window` | 7 | Adds Workbox's license to the credits page |

## Steps

Each is test-first, on its own branch from `main`, and ends with all tests passing. The end-to-end test grows with the steps.

Done: the game record, which turns a game into what's stored (PGN with `[%clk]`, outcome, time left) and back (`STORE-02`).

1. **Storage.** Save, find and list games in IndexedDB, with the 1,000 limit, the two-tab refusal and upgrades. Nothing on screen. (`STORE-03`, `04`, `09`, `10`, `12`, `15`)
2. **Save and resume.** The router and a Home screen with New game; save after each move; Resume or Resign from Home; the Home link on Play; the color is remembered. The existing end-to-end tests start from Home. (`STORE-01`, `02`; `FLOW-03`, `09`, `10`, `15`; `CLOCK-10`; `RULES-01`; `A11Y-12`)
3. **When saving goes wrong.** Persistent storage, failure and other-tab messages, and deleting a game the bot failed in. (`STORE-08`, `10`, `11`, `15`; `BOT-12`)
4. **Past games and watching.** The list and its empty message; the board from your side, step buttons and keys, the result, spoken moves. Stockfish isn't loaded. (`REPLAY-01` to `04`, `08`, `09`, `11`)
5. **Replay extras.** Select a move to jump to it; highlight it; show the clock; autoplay (Play and Pause, one move a second); the Replay button at the end of a game. (`REPLAY-05` to `07`, `10`, `12`; `RESP-06`)
6. **Backup.** Settings with export and import, PGN export, and the 1,000-game warnings. (`FLOW-11`; `STORE-05` to `07`, `13`, `14`, `16`)
7. **Offline.** Icon and manifest; a service worker with the app, engine and credits pages cached; `netlify.toml`, with a test that its headers match `nginx.conf`. (`PWA-01`, `02`, `05`)
8. **Prompts.** The update prompt, and the install suggestion: it recommends exporting, and on iPhone gives the steps and says to import in the installed app. (`PWA-03`, `04`)
9. **Finish.** A full game from New game to Replay, end to end; README; the manual checks (`A11Y-18`, `19`; `PWA-06`). Delete this plan.

## Spec changes

Make each with the step it affects. IDs are never reused.

| Step | Spec | Change |
|---|---|---|
| 1 | [Storage](specs/storage.md) | Add `STORE-15`: a second unfinished game, or reopening a finished one, is refused and the player told. The profile is `[M5]` |
| 2 | [App flow](specs/app-flow.md) | `FLOW-02`: Home, New game and Past games are `[M4]`, the rating `[M5]`. Add `FLOW-15`: the Home link on Play, which pauses and saves. `FLOW-09`, `10`: what's shown, including after a reload |
| 2 | Storage | `STORE-01`: saved from the player's first move |
| 3 | [Adaptive bot](specs/adaptive-bot.md) | `BOT-12`: the saved game is deleted |
| 4 | [Replay](specs/replay.md) | `REPLAY-01`: mode and ratings are `[M5]`; full moves. `REPLAY-02`: no longer proposed. `REPLAY-04`: where the keys work. Add `REPLAY-11`: each step is announced |
| 5 | Replay, App flow | `REPLAY-06`: 0:00 at the end of a game lost on time. `REPLAY-10` and `FLOW-07`: the button is "Replay"; until milestone 5 it's on the end-of-game message. Add `REPLAY-12`: autoplay |
| 6 | Storage | `STORE-05`: finished games only. Add `STORE-16`: a bad file imports nothing and says why. `STORE-13`, `14` and "Deleting games by hand" are no longer proposed; `14` reports how many weren't kept |
| 8 | [PWA](specs/pwa.md) | `PWA-03`: hidden while a game is unfinished. `PWA-04`: no longer proposed; iPhone wording |
| 9 | [Design](../DESIGN.md), README, CLAUDE.md | Milestone 4 done |
