# Engineering

How Spar is structured, tested, built and deployed.

## Code structure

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

`game/`, `engine/`, `rating/` and `storage/` contain no React. React components call into them; they never call into React.

## Stockfish

Spar uses the lite, single-threaded build from the [`stockfish`](https://github.com/nmrugg/stockfish.js) package: about 1.9 MB, and far stronger than any player. `npm run copy-engine` puts its two files in `public/engine/` (not committed) before the dev server or a build starts.

## Calibration

Measures how strong the bot is at each level ([what it does](specs/adaptive-bot.md#notes)), with the `calibrate` command in [CLAUDE.md](../CLAUDE.md#commands).

It plays 3,850 games, up to 8 at a time, which takes an estimated 2–3 hours, so keep the computer awake. Run it again to carry on after a stop. Add `-- --games 20` for a rougher, shorter run. The summary is printed and saved to `calibration-results/summary.txt`; that folder isn't committed.

## Code quality

- **ESLint** with `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`
- **Prettier** for formatting
- **Type-checking** with `tsc --noEmit`, in strict mode

These run in Docker alongside the tests, before anything is pushed (commands: [CLAUDE.md](../CLAUDE.md#commands)).

TypeScript stays on 6.0 until `typescript-eslint` supports 7. `eslint-plugin-jsx-a11y` doesn't declare ESLint 10 support yet, so `package.json` overrides its peer dependency.

## Testing

All tests run in Docker, locally, before anything is pushed. Changes that only touch docs (Markdown files) can skip them. There's no hosted CI.

| Layer | Tool | Covers |
|---|---|---|
| Unit | Vitest | Glicko-2, clock, game endings, bot policy (fixed seed), storage (`fake-indexeddb`) |
| Component | Vitest + Testing Library | Board input, highlights, promotion, accessible names |
| End-to-end | Playwright | A full game from New game to Replay, at desktop and phone sizes, with axe-core checks |
| Manual | By hand, each milestone | `[manual]` criteria in the specs and [standards](standards.md) |

Test names start with the IDs of the criteria they cover (see [Specs](specs/README.md)).

All tests live in `tests/`, never beside the code. `tests/unit/` has one folder per feature, matching `src/`: `*.test.ts` files run in Node and component tests (`*.test.tsx`) run in jsdom. Playwright tests are in `tests/e2e/`.

### Test-driven development

Spar is built test-first. For each acceptance criterion:

1. **Red:** write a test named after the criterion, run it, and watch it fail for the right reason.
2. **Green:** write the simplest code that makes it pass.
3. **Refactor:** tidy the code and the test, keeping every test green.

- **Bugs** start with a failing test that reproduces them.
- **Never change a test just to make it pass.** Change it only when the spec changes.
- **UI:** start with a component test (Testing Library) for the behavior. Grow each milestone's end-to-end test step by step, adding the failing part before building it, so every step ends with all tests passing.
- **Exceptions:** `[manual]` criteria, and exploratory spikes such as tuning the bot's weakening. Throw spike code away, or cover it with tests before keeping it.
- Commit when the tests are green.

## Docker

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

**Development and tests** (`compose.yaml`; commands: [CLAUDE.md](../CLAUDE.md#commands))
- `dev`: the Vite dev server with the source mounted, at **`http://localhost:5173`** (`strictPort` on).
- `test`: format check, lint, type-check, unit and component tests.
- `web`: the production image.
- `e2e`: Playwright in Microsoft's official image, so browsers are the same on every machine. It runs desktop, Pixel, iPhone and 320 px profiles against `web`, sharing its network because cross-origin isolation needs `localhost` or HTTPS. It also checks that the production image is isolated.

**Where games are stored.** Browser storage belongs to an exact address, including the port. `localhost:5173`, `localhost:8080` and the Netlify site each keep separate games, so the ports stay fixed. Use export/import to move games between them.

## Deployment

The project owner deploys to **Netlify**, which builds from the repository and serves the static output. `netlify.toml` must send the same headers as `nginx.conf`, plus the `index.html` fallback. Check `crossOriginIsolated` on deploy previews.

## Licensing

Spar is GPL-3.0, as required for bundling Stockfish. The README credits Stockfish, with a link to its license.

A public site sends these to every visitor, so the app links to a credits page (`public/credits.html`, [FLOW-13](specs/app-flow.md)). `npm run copy-licenses` puts the license texts in `public/licenses/` (not committed). When upgrading Stockfish.js, update the version on that page. Spar's repository must be public before deploying, or its source link won't work.
