# Spar

A local-only web app for playing 15+0 chess games against an adaptive bot, with replay of saved games. TypeScript, React and Vite; chess.js for rules; Stockfish (WebAssembly) in a Web Worker; plain IndexedDB.

**Status: version 1 is live, and all six milestones are done.** Work is now testing and small improvements: see the [roadmap](README.md#roadmap). Update this line if a new milestone starts.

## Where things are
- [DESIGN.md](DESIGN.md): goals, key decisions, milestones
- [docs/specs/](docs/specs/README.md): one spec per feature, as numbered acceptance criteria (e.g. `CLOCK-05`)
- [docs/standards.md](docs/standards.md): accessibility (WCAG 2.2 AA) and responsive rules that apply to everything
- [docs/engineering.md](docs/engineering.md): folder layout, testing, Docker, deployment

## How to work
- Work from the spec for the feature being changed. Read it, and the standards, before starting.
- Follow TDD (see [Test-driven development](docs/engineering.md#test-driven-development)). Write the failing test first, run it and show it failing, then write the code that makes it pass. Don't change a test to make it pass unless the spec changed.
- Every test name starts with the criterion IDs it covers: `test("BOARD-04: …")`.
- If behavior changes, update the spec in the same change. Keep each fact in one place.
- Don't invent requirements. If a spec is unclear or missing something, ask. Criteria marked _(proposed)_ aren't decided yet: check with the owner before building them.
- Keep docs lean. Don't add new documents unless asked.

## Rules
- chess.js is the source of truth for rules and game state. Stockfish only suggests the bot's moves, and they're validated before being played.
- `game/`, `engine/`, `rating/` and `storage/` are plain TypeScript with no React.
- No new dependencies without asking. Storage uses plain IndexedDB, with no wrapper library.
- Every UI change must meet [docs/standards.md](docs/standards.md): keyboard, screen reader, contrast, and phone layouts from 320 px.
- All tests run in Docker, locally, before anything is pushed, except for changes that only touch docs. There's no hosted CI: don't add GitHub Actions.
- Don't deploy. The owner deploys to Netlify.
- Use only the documented Docker commands, plus ones that only read. If a task needs something else, ask first.

## Commands
There's no Node on the host: run everything through Docker.

```bash
# Run
docker compose run --rm --build --service-ports dev             # dev server, http://localhost:5173; reloads on code changes; Ctrl+C stops it
docker compose up --build web                                   # production image, http://localhost:8080; rerun after a change
docker compose --profile tools down -v                          # stop and remove all of Spar's containers, including dev, and package volumes; games are in the browser

# Test: run both of the first two before pushing
docker compose run --rm --build test                            # format check, lint, type-check, unit and component tests
docker compose up --build --exit-code-from e2e e2e              # end-to-end and axe-core, against the production image; leaves web running, so run down after
docker compose run --rm --build test npm run test:watch         # TDD loop
docker compose run --rm --build test npx vitest run <file> -t "BOARD-04"    # one unit or component test; if none say "passed", nothing matched
docker compose build web e2e && docker compose run --rm e2e npx playwright test <file> --project=<desktop|pixel|iphone|narrow>    # one end-to-end file; some tests only run on pixel; run down after, and first if web is running

# Change files
docker compose run --rm --build test npm run format             # apply Prettier to everything except Markdown
docker compose run --rm --build dev npm install --save-exact <package>@<version>    # add (--save-dev for tools) or upgrade an approved package, and the lockfile
docker compose run --rm --build test npm run calibrate          # measure the bot's strength (2–3 hours); replaces calibration-results/summary.txt
```

- After changing settings (`compose.yaml`, `nginx.conf`, `vite.config.ts`), stop and rerun the command. There's no `.env`.
- If a build fails, fix it and rerun. Don't trust a container that's still running: it may have the old code.
- When upgrading Playwright, change its tag in the `Dockerfile` to match.
