# Working on Spar

You only need Docker. Nothing runs directly on the computer.

A change is done when its [spec's](docs/specs/README.md) criteria pass, the [standards](docs/standards.md) are met, and it works on a phone as well as a desktop.

## Project structure

```
src/
  board/        chess board and pieces (React)
  game/         game state, clock, game endings
  engine/       Stockfish worker and bot move selection
  rating/       Glicko-2
  storage/      game storage (IndexedDB)
  replay/       game history and replay (React)
  app/          screens and routing (React)
tests/
  unit/         unit and component tests, one folder per feature
  e2e/          browser tests (Playwright)
public/         icons and the credits page
scripts/        calibration of the bot's strength
Dockerfile      images for development, tests and production
compose.yaml    dev server, checks, production version, browser tests
nginx.conf      serving and headers for the production version
netlify.toml    Netlify build settings and headers
```

## Docker commands

On Windows, use PowerShell 7 or later, as `&&` doesn't work in the older Windows PowerShell.

### While you work

Start the dev server, then open http://localhost:5173. It shows your changes as you save them.

```bash
docker compose up -d --build dev
```

To run one unit test:

```bash
docker compose run --rm --build test npx vitest run <file>
```

### When the change is ready

Run these in order. If one fails, fix the problem and start again from the top.

```bash
# 1. Format
docker compose run --rm --build test npm run format

# 2. Checks and unit tests
docker compose run --rm --build test

# 3. Browser tests
docker compose build e2e-web e2e && docker compose run --rm e2e

# 4. Update the production version, http://localhost:8080
docker compose up -d --build web

# 5. Clean up: the browser tests' container, then Spar's old images
docker compose rm -sf e2e-web
docker image prune -f --filter label=com.docker.compose.project=spar
```

### Good to know

- **Don't use `docker compose down`.** It deletes the `dev` and `web` containers. Stop them from Docker Desktop instead.
- **After a package change,** `dev` keeps its old packages. Run `docker compose rm -sfv dev`, then `docker compose up -d --build dev`.

## Testing

All tests pass in Docker before anything is pushed. Changes that only touch Markdown files can skip them. There's no hosted CI.

| Layer | Tool | Covers |
|---|---|---|
| Unit | Vitest | Glicko-2, clock, game endings, bot policy (fixed seed), storage (`fake-indexeddb`) |
| Component | Vitest + Testing Library | Board input, highlights, promotion, accessible names |
| Browser | Playwright | A full game from New game to Replay, at desktop and phone sizes, with axe-core checks |
| Manual | By hand | `[manual]` criteria in the specs and standards |

Tests live in `tests/`, never beside the code. `*.test.ts` files run in Node, and `*.test.tsx` files run in jsdom.

### Test-driven development

For each acceptance criterion:

1. **Red:** write a test [named after the criterion](docs/specs/README.md#conventions), run it, and watch it fail for the right reason.
2. **Green:** write the simplest code that makes it pass.
3. **Refactor:** tidy the code and the test, keeping every test green.

- **Bugs** start with a failing test that reproduces them.
- **Never change a test just to make it pass.** Change it only when the spec changes.
- **UI** starts with a component test. Grow the browser test step by step, so every step ends with all tests passing.
- **Exceptions:** `[manual]` criteria, and exploratory spikes. Throw spike code away, or cover it with tests before keeping it.

## Code quality

ESLint, Prettier and strict type-checking run with the unit tests.

TypeScript stays on 6.0 until `typescript-eslint` supports 7. `eslint-plugin-jsx-a11y` doesn't declare ESLint 10 support yet, so `package.json` overrides its peer dependency.

## Calibration

Measures how strong the bot is at each level ([what it does](docs/specs/adaptive-bot.md#notes)). Ask first: even a short run replaces `calibration-results/summary.txt`.

```bash
docker compose run --rm --build test npm run calibrate
```

It plays 3,850 games, up to 8 at a time, which takes an estimated 2–3 hours, so keep the computer awake. Run it again to carry on after a stop. Add `-- --games 20` for a rougher, shorter run. The summary is printed and saved to `calibration-results/summary.txt`; that folder isn't committed.

## Upgrading Stockfish

The build copies the engine and license texts into `public/`, and they aren't committed. When upgrading, update the version in `public/credits.html` and `tests/e2e/credits.spec.ts`, and the engine's file names in `package.json` and `src/engine/stockfish.ts` if they changed.

## Deployment

The project owner deploys to Netlify, which builds from the repository. `netlify.toml` and `nginx.conf` must send the same headers, so change them together.
