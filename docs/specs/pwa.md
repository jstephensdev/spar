# PWA (installable and offline)

Milestone 4 · Prefix `PWA`

Spar can be installed to a home screen or desktop and works with no connection. Installing also protects saved games: iOS Safari deletes a site's data after 7 days without a visit unless the site is on the Home Screen.

## Acceptance criteria
- **PWA-01** Spar meets browsers' installability requirements: a web manifest (name, short name, icons including 192 px and 512 px maskable, theme and background colors, standalone display) and a service worker.
- **PWA-02** After one visit online, Spar loads, and a full game against the bot can be played, with no connection.
- **PWA-03** When a new version is available, Spar shows a "New version available: reload" prompt. It never reloads on its own, and never during a game.
- **PWA-04** When Spar isn't installed, it suggests installing, explains that this keeps saved games safe, and recommends exporting as a backup. The suggestion can be dismissed permanently _(proposed)_.
- **PWA-05** Served from the offline cache, the page is still cross-origin isolated (`crossOriginIsolated` is `true`), so multi-threaded Stockfish works offline.
- **PWA-06** On a real iPhone, Spar can be added to the Home Screen, opens standalone and plays a full game offline. `[manual]`

## Out of scope
Push notifications, background sync.

## Notes
- Build with `vite-plugin-pwa` in prompt mode; precache the app and the Stockfish files.
- iOS has no install prompt, so on iOS the suggestion explains the steps: Share, then Add to Home Screen.
- Use a Stockfish build with a smaller neural network file, to keep the cache small on phones.
