/** What the browser can offer: a new version of Spar, or installing it. */
export type PwaState = {
  /** Switches to the new version and reloads (PWA-03). */
  update?: () => void;
  /** How Spar can be installed, if it isn't yet (PWA-04). */
  install?: { kind: "button"; install: () => void } | { kind: "ios" };
};

export type Pwa = {
  subscribe: (listener: () => void) => () => void;
  snapshot: () => PwaState;
};

/** The part of vite-plugin-pwa's registerSW used here. */
type Register = (options: {
  onNeedRefresh: () => void;
  onNeedReload: () => void;
}) => () => Promise<void>;

/** Chrome's offer to install, which TypeScript doesn't know. */
type InstallOffer = Event & { prompt: () => Promise<unknown> };

/** Made before the app is drawn, as the browser speaks up early. */
export function createPwa(register: Register, win: Window): Pwa {
  const listeners = new Set<() => void>();
  const { userAgent, maxTouchPoints } = win.navigator;
  const installed =
    win.matchMedia("(display-mode: standalone)").matches ||
    (win.navigator as Navigator & { standalone?: boolean }).standalone === true;
  // An iPad calls itself a Mac, but a Mac has no touch screen.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1);

  let state: PwaState = !installed && ios ? { install: { kind: "ios" } } : {};
  const set = (changes: PwaState) => {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  };

  // Whether the player asked for the new version, and whether it has taken over.
  let asked = false;
  let active = false;
  const skipWaiting = register({
    onNeedRefresh: () =>
      set({
        update: () => {
          if (active) return win.location.reload();
          asked = true;
          void skipWaiting();
        },
      }),
    // Another tab can switch versions too, and that mustn't reload this one.
    onNeedReload: () => {
      active = true;
      if (asked) win.location.reload();
    },
  });

  win.addEventListener("beforeinstallprompt", (event) => {
    // Kept for our own button.
    event.preventDefault();
    const offer = event as InstallOffer;
    set({
      install: {
        kind: "button",
        install: () => {
          // It can be used only once.
          set({ install: undefined });
          void offer.prompt();
        },
      },
    });
  });
  win.addEventListener("appinstalled", () => set({ install: undefined }));

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => state,
  };
}
