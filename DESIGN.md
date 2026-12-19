# Spar — Design

> An adaptive chess opponent that plays just above your level.

Spar is a web app for playing timed chess games against a bot whose strength adapts to your rating. Every game is saved locally and can be replayed move by move.

This document records the design decisions for version 1. It is a living document: update it when a decision changes, and note why.

---

## 1. Goals and non-goals

### Goals (v1)
- Play a full **15-minute (15+0)** game against a bot, in the browser.
- The bot adapts to the player's **Glicko-2 rating** and plays slightly **above** it by default, so the player is stretched rather than coasting.
- Every game is **stored locally** and can be **replayed** in a separate view, including clock times.
- **Accessible:** meets **WCAG 2.2 Level AA**. A game can be played start to finish with only a keyboard or a screen reader (see [Accessibility](#10-accessibility)).
- **Mobile-friendly:** a responsive, mobile-first layout that works from a 320 px phone to a desktop, and an **installable PWA** that works offline (see [Mobile and responsive design](#11-mobile-and-responsive-design)).
- **Runs in Docker** for both development and a production-like build (see [Docker](#docker)).
- Clean, tested, well-structured code that is pleasant to read on GitHub.

### Non-goals (v1)
- Lessons, puzzles, or structured teaching content
- Accounts, a backend, or syncing across devices
- Playing against other people
- Engine analysis / evaluation graphs in replay
- Opening books, premoves, takebacks, draw offers
- Native iOS / Android apps (Spar is a responsive, installable web app instead)

---

## 2. Key decisions

| Area | Decision | Why |
|---|---|---|
| Platform | Web app, local-only | No backend to build or host; focus stays on the bot |
| Language / UI | TypeScript + React (Vite) | Typed, fast tooling, widely understood |
| Rules | chess.js | Correct, well-tested rules; not where the interesting work is |
| Engine | Stockfish (WebAssembly) in a Web Worker | Strong, free, runs off the main thread |
| Board UI | Built from scratch | Showcases frontend work |
| Pieces | cburnett SVG set | Open-licensed, familiar to chess players |
| Rating system | Glicko-2 | Tracks uncertainty: moves fast early, settles later |
| Difficulty | Player picks a mode each game | Simple, and the player stays in control |
| Time control | 15+0 | Matches the original inspiration; no increment |
| Storage | Plain IndexedDB (no library), behind a repository interface | No dependency; learn the platform API; swappable for a backend later |
| Game format | PGN with `%clk` comments + metadata | Standard, portable, importable into other chess tools |
| Layout | Responsive, mobile-first; tap-to-move on phones | Most casual chess is played on phones |
| Installable / offline | PWA (Progressive Web App) | Offline play, and protects saved games from Safari's 7-day storage deletion |
| Containers | Docker: a dev setup (compose) and a production image (nginx) | Repeatable environment; production-like builds locally |
| Hosting | Netlify (static build), deployed by the project owner | Free static hosting that can set the headers multi-threaded Stockfish needs |
| License | GPL-3.0 | Compatible with bundling Stockfish (GPL-3.0) |

---

## 3. Architecture

```
src/
  board/        Board, Square, Piece, PromotionPicker      (React)
  game/         game state machine, clock, game endings     (plain TS)
  engine/       Stockfish worker wrapper, BotPolicy impls   (plain TS)
  rating/       Glicko-2                                    (plain TS)
  storage/      GameRepository interface, IndexedDB impl    (plain TS)
  replay/       GameList, ReplayView                        (React)
  app/          routing, screens, composition               (React)
public/
  manifest.webmanifest, icons                               (PWA)
Dockerfile          multi-stage production image (build → nginx)
compose.yaml        development setup and Playwright runner
nginx.conf          serving and headers for the production image
netlify.toml        Netlify build settings and headers
```

**Rule:** `game/`, `engine/` (move selection), `rating/` and `storage/` contain no React. They are plain TypeScript modules with unit tests. React components call into them; they never call into React.

### Screens
0. **Welcome** (first launch only) — choose a starting level in plain words (see [Starting rating](#starting-rating))
1. **Home** — current rating (marked provisional while it settles), "New game", "Past games"
2. **New game** — choose mode (Warm-up / Spar / Challenge) and color (White / Black / Random)
3. **Play** — board, both clocks, move list, Resign button
4. **Game over** — result, how it ended, rating change, "Review game", "Play again"
5. **Past games** — list of stored games
6. **Replay** — board, move list, clocks at each move, step controls

---

## 4. Board and pieces

### Board
- 8×8 grid with light/dark squares and rank/file coordinates
- Flips when the player is Black
- **Move input:** click-to-move first, drag-and-drop second
- **Highlights:** selected piece, legal destinations, last move, king in check
- **Promotion picker** when a pawn reaches the last rank
- The board is a **controlled component**: it receives a position (FEN) and legal moves as props and reports attempted moves via a callback. It holds no game logic, which means the same component is reused in the Replay view (with input disabled).

### Pieces
- cburnett SVG set, attributed in the README
- Rendered through a single `Piece` component so the set can be swapped later

---

## 5. Playing a game

### State machine

```
setup ──start──▶ playing ──(mate | stalemate | draw rule | timeout | resign)──▶ finished
                    │
                    ├── (app hidden) ──▶ paused ──(app visible again)──▶ playing
                    │
                    └── (app closed) ──▶ saved in progress ──resume──▶ playing
```

### Rules
- Legal moves, check, checkmate, stalemate, and draws by threefold repetition, the 50-move rule and insufficient material all come from chess.js.
- **Player color:** White, Black, or Random.
- **Resign:** yes, the player can resign.
- **No** takebacks, premoves or draw offers in v1. Draws happen only by the rules.
- **The bot never resigns.** Players, especially beginners, need practice converting won positions.

### Clock (15+0)
- Each side starts with 15:00; no increment.
- Remaining time is computed from **timestamps** (`performance.now()` when the turn started), never by counting down with `setInterval`. A display timer only re-renders; it is never the source of truth.
- Under **30 seconds**, the player's clock turns red (optional sound).
- **Timeout:** Spar follows the **standard rules** used by FIDE, Lichess and Chess.com. The side whose time runs out **loses**, even if they were winning on the board, **unless the opponent has insufficient material to mate**, in which case the game is a **draw**. A timeout is therefore a *reason* a game ended, which can lead to a win or a draw (see `Outcome` in the [data model](#data-model)). chess.js does not handle this, so Spar implements it.
  - v1 simplification: the opponent cannot mate if they have only a king, king + bishop, or king + knight. (The strict FIDE rule — "no possible series of legal moves" — is broader; this covers the practical cases.)

### Leaving mid-game
- The game in progress is saved after every move.
- **Hidden** (switching apps or tabs, a phone call, locking the screen): when the page's `visibilitychange` event reports it hidden, **both clocks pause** and the bot stops thinking. When the page is visible again, the game continues where it left off. A phone call should never cost a game on time.
- **Closed** (tab closed, browser quit, or a phone discarding the page in the background): on return, the app offers to **resume**, with both clocks as they were.
- Pausing is acceptable because this is a personal app with no one to cheat.
- Paused time is never counted: the clock records the time a turn started, and that start time is moved forward by the length of each pause.

---

## 6. Adaptive opponent

### Difficulty modes
The player chooses a mode before each game. The bot's target rating is the player's rating plus an offset:

| Mode | Offset | Approx. expected player score |
|---|---|---|
| Warm-up | +0 | ~50% |
| Spar (default) | +75 | ~40% |
| Challenge | +175 | ~27% |

The target is clamped to **400–2800**.

Playing stronger bots does not distort the player's rating: Glicko-2 updates from the opponent's rating, so a loss to a stronger bot costs little and a win gains a lot.

### BotPolicy interface
All move-selection strategies sit behind one interface, so they can be swapped and compared:

```ts
interface BotPolicy {
  readonly id: string;            // e.g. "multipv-softmax@1"
  chooseMove(input: {
    fen: string;
    targetRating: number;
    clock: { botMs: number; playerMs: number };
    rng: () => number;            // seeded
  }): Promise<{ move: string; thinkMs: number }>;
}
```

`id` includes a version and is stored with each game (`botPolicyId`), so results can be compared across bot versions.

### Weakening the engine
- **≥ ~1320:** Stockfish's built-in `UCI_LimitStrength` + `UCI_Elo` can be used.
- **< ~1320:** Spar's own policy (and a candidate for all ratings, for consistency):
  1. Ask Stockfish for the top *N* moves (**MultiPV**) at a limited depth.
  2. Pick among them with a **softmax over evaluations**. A **temperature** parameter, higher at lower ratings, controls how often weaker moves are chosen.
  3. Occasionally allow a **mistake** (a move outside the top *N*), with a probability that rises at lower ratings.
  4. Search **depth / node limits** also scale with target rating.
- The mapping from target rating → (temperature, depth, mistake rate) is a set of tunable parameters. Getting it right is milestone 5.

### Human-like timing
- The bot never moves instantly.
- **Budget per move:** `remaining ÷ estimatedMovesLeft`, where `estimatedMovesLeft ≈ max(20, 40 − moveNumber / 2)`.
- Spend more of the budget in complex positions (many legal moves, captures available, close evaluations among top moves) and less on forced or obvious moves.
- Play faster when its own clock is low, and **never lose on time through carelessness**.

### Seeded randomness
- All randomness in the bot uses a **seeded PRNG**. The seed is stored with each game.
- Tests are deterministic, and any odd bot move can be reproduced exactly.

### Two bot ratings
- `botTargetRating` — what was requested
- `botRating` — the bot's **measured** strength at that target

In early versions they are equal. Calibration (below) is what separates them. Glicko-2 updates use `botRating` together with the bot's uncertainty, `botRd` (see [Rating](#7-rating-glicko-2)).

### Calibration and measurement
- Run **bot-vs-bot** games and games against fixed Stockfish levels to map target → actual strength.
- In real play, compare the player's **actual** score against the **expected** score for each mode. The question for the write-up: *"I asked for a 40% bot. Did I get one?"*

---

## 7. Rating (Glicko-2)

### Starting rating
Most players don't know their rating, so the first-launch screen never asks for a number. It asks the player to describe themselves in plain words, and sets the rating behind the scenes:

| Choice shown to the player | Starting rating |
|---|---|
| "I'm learning how the pieces move" | 800 |
| "I play casually" | 1200 |
| "I play regularly or in a club" | 1600 |
| "Not sure" | 1000 |

A wrong guess fixes itself quickly. With the maximum starting uncertainty (RD 350), each early game moves the rating by roughly **150–200 points**. After 5–10 games the bot is playing at about the right level, and changes get smaller.

### Provisional ratings
- A rating is **provisional** while its RD is above **110** (the same convention Lichess uses).
- Provisional ratings are shown with a question mark, e.g. **1200?**, with an accessible label such as "1200, provisional".
- While provisional, the New game screen **defaults to Warm-up**: a stretch offset means little while the rating itself is a guess. The player can still choose another mode.

### The bot's uncertainty
Glicko-2 needs an RD for the opponent as well as the player. The bot's RD reflects how sure we are of its measured strength:
- **150** before calibration
- **50** after calibration (milestone 5)

It is stored with each game as `botRd`.

### Parameters and updates
- **Initial RD:** 350. **Initial volatility:** 0.06. **System constant (τ):** 0.5.
- **Update after every game**, treating each game as one rating period.
- **Inactivity:** before a new game, increase RD for each full day since the last game (`φ' = √(φ² + σ² · days)`, on the Glicko-2 scale), capped at 350.
- **Every finished game is rated.**
- Implementation is pure functions in `rating/glicko2.ts`, tested against the **worked example in Glickman's Glicko-2 paper**.

---

## 8. Storage

### Approach
- **Plain IndexedDB**, local to the browser, with no wrapper library
- All access goes through a `GameRepository` interface. A future backend, or a switch to a library such as `idb` or Dexie, is a second implementation; UI code does not change.

**Why no library:** Spar's storage needs are small (two stores, a handful of queries), and working with the raw API is a chance to learn IndexedDB properly and write about it. The cost is some boilerplate, kept small by the rules below.

```ts
interface GameRepository {
  saveGame(game: Game): Promise<void>;
  getGame(id: string): Promise<Game | undefined>;
  listGames(opts?: { limit?: number; before?: number }): Promise<GameSummary[]>;
  getInProgressGame(): Promise<Game | undefined>;
  getProfile(): Promise<PlayerProfile | undefined>;
  saveProfile(profile: PlayerProfile): Promise<void>;
  exportAll(): Promise<Blob>;
  importAll(file: Blob): Promise<{ imported: number; skipped: number }>;
}
```

### Data model

```ts
type Mode = "warmup" | "spar" | "challenge";
type Color = "w" | "b";

// How a game ended. A single type, so impossible combinations
// (e.g. a "1-0" result ended by stalemate) cannot be represented.
type Outcome =
  | { kind: "win";  winner: Color; reason: "checkmate" | "timeout" | "resignation" }
  | { kind: "draw"; reason: "stalemate" | "threefold" | "fifty-move"
                         | "insufficient-material" | "timeout-vs-insufficient-material" };

interface GameBase {
  id: string;                      // uuid
  startedAt: number;               // epoch ms
  playerColor: Color;
  mode: Mode;
  timeControl: { initialMs: number; incrementMs: number };  // 900000, 0
  playerRatingBefore: number;
  playerRdBefore: number;
  botTargetRating: number;
  botRating: number;
  botRd: number;                   // 150 before calibration, 50 after
  botPolicyId: string;
  seed: number;
  pgn: string;                     // moves with [%clk h:mm:ss] per move
}

type Game =
  | (GameBase & { status: "in-progress" })
  | (GameBase & {
      status: "finished";
      endedAt: number;
      outcome: Outcome;
      playerRatingAfter: number;
    });

interface PlayerProfile {
  rating: number;
  rd: number;
  volatility: number;
  gamesPlayed: number;
  lastPlayedAt?: number;
}
```

- A finished game always has an `outcome`, an `endedAt` and a `playerRatingAfter`; a game in progress never does. The type enforces this.
- The PGN result tag (`1-0`, `0-1`, `1/2-1/2`, or `*` in progress) is **derived** from `Outcome` when the PGN is written. It is never stored as a separate field that could disagree.

### IndexedDB schema

| Object store | Key | Indexes |
|---|---|---|
| `games` | `id` | `endedAt` (newest-first listing), `status` (find the game in progress) |
| `profile` | fixed key `"me"` | — |

### Working with raw IndexedDB
- **One small Promise helper** (`requestToPromise`, plus one that resolves when a transaction completes) wraps IndexedDB's event-based requests. Everything else in `storage/` uses `async`/`await`.
- **Schema versions:** the database version is a number. `onupgradeneeded` runs an ordered list of migration steps, one per version, so a user on any older version is upgraded step by step. Never edit an old step; add a new one.
- **Transaction rule:** inside a transaction, only `await` IndexedDB requests. Awaiting anything else (a `fetch`, a timer, other async work) lets the transaction auto-commit early, and later requests fail. Do non-IndexedDB work before opening the transaction or after it completes.
- **Blocked upgrades:** handle `onblocked` / `onversionchange` so an upgrade isn't stuck when Spar is open in another tab (close the old connection and ask the user to reload).
- **Errors:** every request and transaction error rejects its Promise; quota errors are reported to the user with a prompt to export their games.
- **Tests** run against `fake-indexeddb` in Vitest.

### Protecting the data
- **Export / import** all games as one JSON file (and PGN export for use in other chess tools)
- Call `navigator.storage.persist()` to reduce the chance the browser evicts the data

---

## 9. Replay

- **Past games list:** date, result, how it ended, player color, mode, both ratings, move count; newest first
- **Replay view:** the same Board component (input disabled), clickable move list, both clocks as they stood at each move
- **Controls:** ← / → to step, Home / End to jump, plus on-screen buttons
- The **Game over** screen has a "Review game" button that opens the replay directly

---

## 10. Accessibility

**Target: WCAG 2.2 Level AA.** Accessibility is part of each milestone's definition of done, not a later polish pass.

### Keyboard play (2.1.1 Keyboard, 2.4.3 Focus Order, 2.4.7 Focus Visible)
- The board is a single tab stop. **Arrow keys** move focus between squares; **Enter / Space** selects a piece and then its destination; **Escape** cancels a selection.
- The promotion picker, Resign button and every other control are reachable and usable by keyboard.
- Focus is always clearly visible, and never hidden behind other content (2.4.11 Focus Not Obscured).
- **Text move entry:** an input where moves can be typed in algebraic notation (`e4`, `Nf3`, `O-O`). Fast for keyboard users and essential for many screen reader users.

### Drag-free play (2.5.7 Dragging Movements)
- Click-to-move is always available, so drag-and-drop is never the only way to move.

### Screen readers (1.3.1 Info and Relationships, 4.1.2 Name, Role, Value, 4.1.3 Status Messages)
- Each square has an accessible name with its coordinate and contents, e.g. "e4, white knight" or "d5, empty".
- Moves are announced through a polite **live region** in spoken form: "Bot played knight to f3, check."
- Game events (check, game over, result, rating change) are announced.
- Clocks are **not** announced every second. They are announced at thresholds (5 minutes, 1 minute, 30 seconds, 10 seconds), and the current time can be read on demand.
- Screens have meaningful page titles (2.4.2) and a logical heading structure.

### Color and contrast (1.4.1 Use of Color, 1.4.3 Contrast, 1.4.11 Non-text Contrast)
- Text meets **4.5:1** contrast. Pieces, square highlights and focus indicators meet **3:1** against what's around them.
- Color is never the only signal: legal destinations use dots/rings, the last move uses a marker as well as a tint, check uses an outline as well as red, and a low clock shows an icon as well as turning red.
- The default board colors are checked for these ratios; any later board themes must pass too.

### Layout and motion (1.4.10 Reflow, 1.4.4 Resize Text, 2.5.8 Target Size)
- Usable at 320 CSS px wide and at 200% zoom without loss of content.
- Squares and buttons are at least **24×24 CSS px**.
- Piece animations respect `prefers-reduced-motion`.
- Sounds are never the only cue for anything.

### Timed games (2.2.1 Timing Adjustable)
- The game clock is an **essential** time limit: removing or extending it would change what the activity is, so it falls under WCAG's essential exception.
- Even so, a longer or untimed mode is a good future option for players who need more time (see [Later ideas](#14-later-ideas)).
- Nothing outside the game itself is timed.

### Testing
- **eslint-plugin-jsx-a11y** in linting
- **axe-core** (via `@axe-core/playwright`) run on every screen in the end-to-end test
- **Manual checks** each milestone: a full game with keyboard only, and a full game with VoiceOver
- Automated tools catch only part of WCAG, so the manual checks are required, not optional.

---

## 11. Mobile and responsive design

**Mobile-first:** styles are written for a phone first, and larger layouts are added on top. Spar works from a **320 px** wide phone up to a desktop, in portrait and landscape.

### Layout
- **Portrait phone:**
  ```
  ┌────────────────────┐
  │ Bot      ⏱ 14:32   │
  │ ┌────────────────┐ │
  │ │                │ │
  │ │     board      │ │
  │ │  (full width)  │ │
  │ │                │ │
  │ └────────────────┘ │
  │ You      ⏱ 13:58   │
  │ 1. e4 e5 2. Nf3 …  │  ← move list: horizontal strip, expandable
  │ [ Resign ]  [ ⋯ ]  │
  └────────────────────┘
  ```
- **Tablet, landscape phone or desktop:** board on the left; a side panel on the right with both clocks, the move list and controls.
- The **board is sized to the smaller of the available width and height** (CSS `aspect-ratio` and container queries), so it always fits on screen without scrolling.
- Use **`dvh`** units so mobile browser toolbars don't cut off the layout, and **safe-area insets** so nothing sits under a notch or home indicator.
- The same layout rules apply to the Replay view.

### Touch input
- **Tap-to-move** is the main input on phones. Drag-and-drop also works, built on **pointer events** so one code path handles mouse, touch and pen.
- The board sets `touch-action: none` so dragging a piece doesn't scroll the page.
- At 320 px wide, squares are 40 px, above the 24 px minimum target size (see [Accessibility](#10-accessibility)).
- **Resign asks for confirmation**, because accidental taps are easy on a phone.
- The **text move box is collapsed by default on small screens**, because the on-screen keyboard would cover the board.

### Phone behavior
- **Screen stays awake** during a game, using the Screen Wake Lock API (released when the game ends or the page is hidden).
- **Clocks pause when the app is hidden** (see [Leaving mid-game](#leaving-mid-game)).
- **Performance:** a weakened bot needs little computing power. Keep Stockfish's hash table small, and use a build with a smaller neural network file so the download and offline cache stay modest on phones.

### Installable PWA (offline)
- Spar is a **Progressive Web App**: a web manifest (name, icons, theme colors) plus a service worker, built with `vite-plugin-pwa`.
- **Offline:** the app and the Stockfish files are cached, so Spar works with no connection. Nothing else needs the network, because all data is local.
- **Why it matters for data:** iOS Safari deletes a site's stored data after **7 days without a visit**, unless the site is added to the Home Screen. Installing Spar as a PWA protects the game history. The app suggests installing, and still recommends export as a backup.
- **Updates:** when a new version is available, Spar shows a "New version: reload" prompt. It **never reloads during a game**.
- The service worker must keep the COOP/COEP headers on cached files, so multi-threaded Stockfish still works offline.

### Testing on phones
- **Playwright device projects** (an iPhone and a Pixel profile) run the full-game test and the axe accessibility checks at phone sizes.
- **Manual check on a real iPhone in Safari** each milestone, because emulation misses Safari's quirks. Include installing the PWA and playing offline.

---

## 12. Engineering

- **Accessibility checks:** see [Accessibility → Testing](#testing)
- **Phone checks:** see [Testing on phones](#testing-on-phones)
- **Unit tests (Vitest):** Glicko-2 math, clock, game-ending detection (including timeout vs insufficient material), bot policy with a fixed seed, repository (with fake-indexeddb)
- **End-to-end test (Playwright):** one full scripted game from New game to Replay
- **CI (GitHub Actions):** lint, type-check, test on every push and pull request
- **Formatting / linting:** Prettier + ESLint

### Docker

The container builds and serves Spar's files and provides a repeatable development environment. **It never stores game data**: games live in the browser's IndexedDB (see [Where games are stored](#where-games-are-stored)).

#### Production image (`Dockerfile`, multi-stage)
- **Stage 1 — build:** a pinned Node image installs dependencies (`npm ci`) and runs `vite build`.
- **Stage 2 — serve:** a pinned **`nginx-unprivileged`** image (runs as a non-root user) serves only the built files. Final image is around 50 MB.
- `nginx.conf`:
  - **COOP/COEP headers** (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`) so multi-threaded Stockfish works
  - Security headers, including a Content Security Policy
  - Correct `application/wasm` type for Stockfish
  - Long cache lifetimes for hashed asset files; no caching for `index.html` and the service worker
  - Fallback to `index.html` for app routes
- A **health check** and a **`.dockerignore`** (excluding `node_modules`, build output and git data).
- Runs at **`http://localhost:8080`**.

#### Development setup (`compose.yaml`)
- A `dev` service runs the Vite dev server with the source folder mounted, so edits reload instantly. Runs at **`http://localhost:5173`**, with Vite's `strictPort` on so it never silently moves to another port.
- If edits on macOS don't trigger a reload, enable Vite's `server.watch.usePolling`.
- An `e2e` service runs the Playwright tests in Microsoft's official Playwright image, so browsers are identical locally and in CI.

#### Where games are stored
- Browser storage belongs to an exact address, including the port. `localhost:5173` (development), `localhost:8080` (production image) and the Netlify site each have **their own separate games**.
- That keeps test games apart from real ones, but changing a port makes games appear to vanish. The ports above are fixed and documented in the README.
- To move games between addresses, use export/import.

### Deployment (Netlify)
- The project owner deploys to **Netlify**, which builds from the repository (`npm run build`) and serves the static output. The Docker image is for local and production-like testing, not for Netlify.
- `netlify.toml` holds the build command and the same **COOP/COEP**, security and caching headers as `nginx.conf`, plus the `index.html` fallback for app routes.
- **The two header configs must stay in sync.** A Playwright test checks that `crossOriginIsolated` is `true` against the production image; check the same on Netlify deploy previews.

### Licensing and attribution
- Spar is **GPL-3.0**.
- Credit **Stockfish** (GPL-3.0) and the **cburnett** piece set in the README, with links to their licenses.

---

## 13. Milestones

Every milestone's "done" includes passing the accessibility checks for what it adds, and working on a phone as well as a desktop.

| # | Milestone | Done when |
|---|---|---|
| 1 | Board + pieces | Both sides can be played legally on one screen, including promotion, by mouse, touch, keyboard and screen reader, from 320 px wide up. Runs in the Docker dev setup, and the production image builds and serves it |
| 2 | Bot opponent | A full game against full-strength Stockfish in a Web Worker |
| 3 | Clock + game endings | A 15+0 game ends correctly in every way it can; clocks pause when the app is hidden |
| 4 | Save + replay | Every game is stored, listed and replayable with clocks; export/import works; Spar installs as a PWA and plays offline |
| 5 | Adaptive bot | Glicko-2 rating, difficulty modes and the weakened BotPolicy are wired up and calibrated |
| 6 | Polish + deploy | Deployed to Netlify, complete README, first blog post |

The PWA lands with storage in milestone 4 because installing it is what protects saved games from Safari's 7-day deletion.

The adaptive bot comes after the full game loop on purpose: tuning is much easier with real games to play and replay.

---

## 14. Later ideas

- Engine analysis in replay: evaluation graph, flagged mistakes
- Automatic difficulty variety (mix of stretch, even and challenge games)
- Other time controls, including a longer or untimed mode
- Maia (human-trained neural network) as an alternative BotPolicy
- Rating history chart
- Move / capture sounds, board themes
- A backend for accounts and sync (a second `GameRepository` implementation)

---

## 15. Open questions

None at the moment. Add questions here as they come up, and move each answer into the relevant section once it's decided.
