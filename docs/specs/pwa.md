# PWA (installable and offline)

Milestone 4 · Prefix `PWA`

Spar can be installed to a home screen or desktop and works with no connection.

## Acceptance criteria
- **PWA-01** Spar meets browsers' installability requirements: a web manifest (name, short name, icons including 192 px and 512 px maskable, theme and background colors, standalone display) and a service worker.
- **PWA-02** After one visit online, Spar loads, and a full game against the bot can be played, with no connection.
- **PWA-03** When a new version is available, Spar shows "New version available" with a Reload button. It never reloads on its own, and the message is hidden while a game is unfinished.
- **PWA-04** When Spar isn't installed, and either the browser offers to install it or it's on an iPhone or iPad, Settings suggests installing, and Home doesn't. It says installing makes Spar feel more like an app, with its own icon and window, and that it works offline but is still a website, not a native app. On an iPhone or iPad it gives the steps (Share, then Add to Home Screen). It doesn't mention saved games or storage.
- **PWA-05** Served from the offline cache, the page is still cross-origin isolated (`crossOriginIsolated` is `true`), so multi-threaded Stockfish works offline.
- **PWA-06** On a real iPhone, Spar can be added to the Home Screen, opens standalone and plays a full game offline. `[manual]`

## Out of scope
Push notifications, background sync.

## Notes
- Build with `vite-plugin-pwa` in prompt mode; precache the app and the Stockfish files.
- iOS has no install prompt, and a Home Screen app there keeps its own storage.
- Use a Stockfish build with a smaller neural network file, to keep the cache small on phones.
