# Spar — Design

> An adaptive chess opponent that plays just above your level.

Spar is a web app for playing timed chess games against a bot whose strength adapts to your rating. Games are saved locally and can be replayed move by move.

This is the design overview for version 1. The details are in:
- [`docs/specs/`](docs/specs/README.md): what each feature does, as numbered, testable acceptance criteria
- [`docs/standards.md`](docs/standards.md): accessibility and responsive-design rules every feature must meet

Specs are kept up to date with the code: when behavior changes, its spec changes in the same pull request.

## Goals

- Play a full **15-minute (15+0)** game against a bot, in the browser. Only the player is on the clock.
- The bot adapts to the player's **Glicko-2 rating** and plays slightly **above** it by default, so the player is stretched rather than coasting.
- Games are **stored locally** (the latest 1,000) and can be **replayed**, including clock times.
- **Accessible:** meets **WCAG 2.2 Level AA**. A whole game can be played with only a keyboard or a screen reader.
- **Mobile-friendly:** responsive and mobile-first, from a 320 px phone to a desktop, and an **installable PWA** that works offline.
- **Runs in Docker** for development, testing and production-like builds.
- Clean, tested, well-structured code that is pleasant to read on GitHub.

## Non-goals (v1)

- Lessons, puzzles or structured teaching content
- Accounts, a backend, or syncing across devices
- Playing against other people
- Engine analysis or evaluation graphs in replay
- Opening books, premoves, takebacks, draw offers
- Native iOS or Android apps

## Key decisions

| Area | Decision | Why |
|---|---|---|
| Platform | Web app, local-only, no backend | Keeps the focus on the bot; nothing to host or secure |
| Language / UI | TypeScript, React, Vite | Typed, fast tooling, widely understood |
| Rules | chess.js is the single source of truth; Stockfish only suggests moves | Stockfish's UCI interface can't validate moves, report how a game ended, or produce notation |
| Engine | Stockfish (WebAssembly, lite single-threaded) in a Web Worker | Strong and free; keeps the UI responsive while it thinks |
| Board | Built from scratch, with its own SVG pieces | Shows frontend skill; full control over accessibility and touch |
| Rating | Glicko-2 | Tracks uncertainty, so a new player's rating settles within 5–10 games |
| Difficulty | Player picks a mode in Settings, set above their rating; it stays until changed | People improve fastest when stretched; the player stays in control |
| Time control | 15+0, on the player's clock only | Matches the original inspiration; one time control keeps calibration simple |
| Timeouts | Running out of time is always a loss | Only the player has a clock, so one simple rule is enough |
| Interruptions | The clock pauses when the app is hidden; games resume after closing | A phone call shouldn't lose a game; personal app, no one to cheat |
| Storage | Plain IndexedDB, no wrapper library | Small needs; no dependency; a chance to learn the platform API |
| Game format | PGN with `%clk` clock comments | Standard; games open in other chess tools |
| Accessibility | WCAG 2.2 AA | Chess apps are often unusable without a mouse or sight |
| Mobile | Mobile-first, installable PWA | Most casual chess is on phones, and an installed app works offline |
| Development | Test-driven: red, green, refactor, starting from each spec criterion | Criteria become tests first, so code is tested by construction |
| Containers | Docker for dev, tests and an nginx production image | Repeatable environment; all tests run locally before every push |
| Hosting | Netlify, deployed by the project owner | Static hosting that can set the headers Spar needs |
| License | GPL-3.0 | Required to bundle Stockfish (GPL-3.0) |

## Architecture

- **chess.js** referees every game. **Stockfish** runs in a Web Worker and only suggests the bot's moves, through a `BotPolicy` interface.
- The core logic (`game/`, `engine/`, `rating/`, `storage/`) is plain TypeScript, with its own unit tests. The React screens use it, but it never uses React, so the rules of the app don't depend on how it looks.
- Storage sits behind a `GameRepository` interface, so a backend could be added later without changing the UI.

Screens: [App flow](docs/specs/app-flow.md).

### Code structure

```
src/
  board/        Board, Square, Piece, PromotionPicker      (React)
  game/         game state machine, clock, game endings     (plain TS)
  engine/       Stockfish worker wrapper, BotPolicy impls   (plain TS)
  rating/       Glicko-2                                    (plain TS)
  storage/      GameRepository interface, IndexedDB impl    (plain TS)
  replay/       GameList, ReplayView                        (React)
  app/          routing, screens, composition               (React)
tests/
  unit/         unit and component tests, one folder per feature (board/, game/, …)
  e2e/          Playwright tests
  setup.ts      component test setup
public/         manifest.webmanifest, icons (PWA)
scripts/        calibration of the bot's strength, run by hand
Dockerfile      multi-stage production image (build → nginx)
compose.yaml    dev server, checks, production image, end-to-end tests
nginx.conf      serving and headers for the production image
netlify.toml    Netlify build settings and headers
```

### Stockfish

Spar uses the lite, single-threaded build from the [`stockfish`](https://github.com/nmrugg/stockfish.js) package: about 1.9 MB, and far stronger than any player. `npm run copy-engine` puts its two files in `public/engine/` (not committed) before the dev server or a build starts.

## Working on the code

### Code quality

- **ESLint** with `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`
- **Prettier** for formatting
- **Type-checking** with `tsc --noEmit`, in strict mode

These run in Docker alongside the tests, before anything is pushed (see [Docker commands](#docker-commands)).

TypeScript stays on 6.0 until `typescript-eslint` supports 7. `eslint-plugin-jsx-a11y` doesn't declare ESLint 10 support yet, so `package.json` overrides its peer dependency.

### Testing

All tests run in Docker, locally, before anything is pushed. Changes that only touch docs (Markdown files) can skip them. There's no hosted CI.

| Layer | Tool | Covers |
|---|---|---|
| Unit | Vitest | Glicko-2, clock, game endings, bot policy (fixed seed), storage (`fake-indexeddb`) |
| Component | Vitest + Testing Library | Board input, highlights, promotion, accessible names |
| End-to-end | Playwright | A full game from New game to Replay, at desktop and phone sizes, with axe-core checks |
| Manual | By hand, each milestone | `[manual]` criteria in the specs and [standards](docs/standards.md) |

Test names start with the IDs of the criteria they cover (see [Specs](docs/specs/README.md)).

All tests live in `tests/`, never beside the code. `tests/unit/` has one folder per feature, matching `src/`: `*.test.ts` files run in Node and component tests (`*.test.tsx`) run in jsdom. Playwright tests are in `tests/e2e/`.

#### Test-driven development

Spar is built test-first. For each acceptance criterion:

1. **Red:** write a test named after the criterion, run it, and watch it fail for the right reason.
2. **Green:** write the simplest code that makes it pass.
3. **Refactor:** tidy the code and the test, keeping every test green.

- **Bugs** start with a failing test that reproduces them.
- **Never change a test just to make it pass.** Change it only when the spec changes.
- **UI:** start with a component test (Testing Library) for the behavior. Grow each milestone's end-to-end test step by step, adding the failing part before building it, so every step ends with all tests passing.
- **Exceptions:** `[manual]` criteria, and exploratory spikes such as tuning the bot's weakening. Throw spike code away, or cover it with tests before keeping it.
- Commit only when the tests are green, and only when asked.

### Docker

The containers build, test and serve Spar. They never store game data: games live in the browser's IndexedDB.

**Production image** (`Dockerfile`)
- Stage 1: a pinned Node image runs `npm ci` and `vite build`.
- Stage 2: a pinned `nginx-unprivileged` image (non-root) serves the built files, at **`http://localhost:8080`**.
- `nginx.conf` sends:
  - the COOP/COEP headers a multi-threaded Stockfish would need (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`)
  - security headers, including a Content Security Policy that allows WebAssembly (`'wasm-unsafe-eval'`) so Stockfish can run
  - the `application/wasm` type
  - long caching for hashed assets, and no caching for `index.html` and the service worker
  - a fallback to `index.html` for app routes
- Include a health check and a `.dockerignore`.

**Development and tests** (`compose.yaml`)
- `dev`: the Vite dev server with the source mounted, at **`http://localhost:5173`** (`strictPort` on).
- `test`: format check, lint, type-check, unit and component tests.
- `web`: the production image.
- `dev`, `test` and `e2e` images hold only packages and browsers, and share the code from this folder, so editing code doesn't leave replaced images behind.
- `e2e`: Playwright in Microsoft's official image, so browsers are the same on every machine. It runs desktop, Pixel, iPhone and 320 px profiles against `web`, sharing its network because cross-origin isolation needs `localhost` or HTTPS. It also checks that the production image is isolated.

**Where games are stored.** Browser storage belongs to an exact address, including the port. `localhost:5173`, `localhost:8080` and the Netlify site each keep separate games, so the ports stay fixed. Use export/import to move games between them.

### Docker commands

[Calibration](#calibration) has its own command.

```bash
# Run
docker compose up --build -V dev                                # dev server, http://localhost:5173; reloads on code changes; Ctrl+C stops it, then run down
docker compose up --build web                                   # production image, http://localhost:8080; rerun after a change; Ctrl+C stops it, then run down
docker compose --profile tools down -v                          # stop and remove dev, web and e2e, and dev's package volume; games are in the browser
docker image prune --filter label=com.docker.compose.project=spar    # after a package change or rebuilding web: delete Spar's replaced images, shown as <none>; leaves other projects alone

# Test: run both of the first two before pushing
docker compose run --rm --build test                            # format check, lint, type-check, unit and component tests
docker compose up --build --exit-code-from e2e e2e              # end-to-end and axe-core, against the production image; leaves web running, so run down after, which also stops dev
docker compose run --rm --build test npx vitest run <file> -t "BOARD-04"    # one unit or component test; if none say "passed", nothing matched
docker compose build web e2e && docker compose run --rm e2e npx playwright test <file> --project=<desktop|pixel|iphone|narrow>    # one end-to-end file; some tests only run on pixel; run down after, and first if web is running, which also stops dev

# Change files
docker compose run --rm --build test npm run format             # apply Prettier to everything except Markdown
docker compose run --rm --build dev npm install --save-exact <package>@<version>    # add (--save-dev for tools) or upgrade an approved package, and the lockfile
```

- After changing settings (`Dockerfile`, `compose.yaml`, `nginx.conf`, `vite.config.ts`) or packages, stop the command, run down, then rerun it. Without down, each dev restart leaves an unused package volume behind.
- If a build fails, fix it and rerun. Don't trust a container that's still running: it may have the old code.
- When upgrading Playwright, change its tag in the `Dockerfile` to match.

### Calibration

Measures how strong the bot is at each level ([what it does](docs/specs/adaptive-bot.md#notes)). Ask first: even a short run replaces `calibration-results/summary.txt`.

```bash
docker compose run --rm --build test npm run calibrate
```

It plays 3,850 games, up to 8 at a time, which takes an estimated 2–3 hours, so keep the computer awake. Run it again to carry on after a stop. Add `-- --games 20` for a rougher, shorter run. The summary is printed and saved to `calibration-results/summary.txt`; that folder isn't committed.

## Deployment

The project owner deploys to **Netlify**, which builds from the repository and serves the static output. `netlify.toml` must send the same headers as `nginx.conf`, plus the `index.html` fallback. Check `crossOriginIsolated` on deploy previews.

## Licensing

Spar is GPL-3.0, as required for bundling Stockfish. The README credits Stockfish, with a link to its license.

A public site sends these to every visitor, so the app links to a credits page (`public/credits.html`, [FLOW-13](docs/specs/app-flow.md)). `npm run copy-licenses` puts the license texts in `public/licenses/` (not committed). When upgrading Stockfish.js, update the version on that page. Spar's repository must be public before deploying, or its source link won't work.

## Milestones

A milestone is done when its specs' criteria pass, the [standards](docs/standards.md) are met for what it adds, and it works on a phone as well as a desktop.

| # | Milestone | Specs | Done when |
|---|---|---|---|
| 1 | Board + pieces | [Board](docs/specs/board.md) | Both sides can be played legally on one screen, by mouse, touch, keyboard and screen reader, including typed moves (A11Y-05). Runs in Docker |
| 2 | Bot opponent | [Game rules](docs/specs/game-rules.md), [Adaptive bot](docs/specs/adaptive-bot.md) | A full game against full-strength Stockfish |
| 3 | Clock + game endings | [Clock](docs/specs/clock.md), [Game rules](docs/specs/game-rules.md) | A 15+0 game, with a clock for the player, ends correctly in every way it can |
| 4 | Save + replay | [Storage](docs/specs/storage.md), [Replay](docs/specs/replay.md), [PWA](docs/specs/pwa.md) | Games are stored and replayable; export/import works; Spar installs and plays offline |
| 5 | Adaptive bot | [Rating](docs/specs/rating.md), [Adaptive bot](docs/specs/adaptive-bot.md) | Ratings, difficulty modes and the weakened bot are wired up and calibrated |
| 6 | Polish + deploy | — | Deployed to Netlify, with [its source public](#licensing); the screen stays awake during a game (RESP-09); complete README, first blog post |

Specs that span milestones tag each criterion with its milestone, such as `[M5]`. [App flow](docs/specs/app-flow.md) grows across milestones 2–5.

The adaptive bot comes after the full game loop on purpose: tuning is much easier with real games to play and replay.

## Later ideas

- Engine analysis in replay: evaluation graph, flagged mistakes
- Automatic difficulty variety (a mix of stretch, even and challenge games)
- Other time controls, including a longer or untimed mode
- Maia (a human-trained neural network) as an alternative `BotPolicy`
- Rating history chart
- Move and capture sounds, board themes
- A backend for accounts and sync
