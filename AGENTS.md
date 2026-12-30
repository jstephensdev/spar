# Working on Spar

- **Docker:** nothing runs directly on the computer. Read [Docker commands](CONTRIBUTING.md#docker-commands) before running anything. Use only those commands, plus ones that only read. If a task needs something else, ask first.
- **Behavior:** work from the feature's [spec](docs/specs/README.md), and update it in the same change. If something is missing, unclear or marked _(proposed)_, ask.
- **UI:** every change must meet the [standards](docs/standards.md).
- **Tests come first:** see [Test-driven development](CONTRIBUTING.md#test-driven-development). All tests pass before a push, unless only docs changed.
- **Decisions:** read [DESIGN.md](DESIGN.md) before changing how something is built. If a request conflicts with it, say so.
- **Ask before adding** a dependency or a document.
- **Private files:** never commit or share `calibration-results/` or exported games (`spar-backup-*.json`, `spar-games-*.pgn`). Don't change or delete calibration results or games saved in the browser.
- **Git:** work on a branch from an up-to-date local `main`, and commit or push only when asked.
- **Deploying:** leave it to the owner.
- **No GitHub Actions:** tests run locally by choice, so don't add or suggest hosted checks.
