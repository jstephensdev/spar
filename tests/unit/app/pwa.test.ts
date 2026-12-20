import { expect, test, vi } from "vitest";
import { createPwa } from "../../../src/app/pwa";

const DESKTOP = "Mozilla/5.0 (X11; Linux x86_64)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)";
/** What an iPad calls itself. */
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";

function setUp({ userAgent = DESKTOP, standalone = false, touchPoints = 0 } = {}) {
  const win = Object.assign(new EventTarget(), {
    navigator: { userAgent, maxTouchPoints: touchPoints },
    matchMedia: () => ({ matches: standalone }),
    location: { reload: vi.fn() },
  });
  const skipWaiting = vi.fn(async () => {});
  let worker!: { onNeedRefresh: () => void; onNeedReload: () => void };
  const pwa = createPwa(
    (options) => {
      worker = options;
      return skipWaiting;
    },
    win as unknown as Window,
  );
  return { pwa, win, worker, skipWaiting, reload: win.location.reload };
}

test("PWA-03: a waiting version is offered, and nothing reloads by itself", () => {
  const { pwa, worker, reload, skipWaiting } = setUp();
  const listener = vi.fn();
  pwa.subscribe(listener);
  expect(pwa.snapshot().update).toBeUndefined();

  worker.onNeedRefresh();

  expect(listener).toHaveBeenCalled();
  expect(pwa.snapshot().update).toBeDefined();
  expect(skipWaiting).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
});

test("PWA-03: Reload switches to the new version, then reloads", () => {
  const { pwa, worker, reload, skipWaiting } = setUp();
  worker.onNeedRefresh();

  pwa.snapshot().update!();
  expect(skipWaiting).toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
  worker.onNeedReload();

  expect(reload).toHaveBeenCalledOnce();
});

test("PWA-03: another tab switching versions doesn't reload this one", () => {
  const { pwa, worker, reload, skipWaiting } = setUp();
  worker.onNeedRefresh();

  worker.onNeedReload();
  expect(reload).not.toHaveBeenCalled();

  // The new version is already in charge, so Reload only has to reload.
  pwa.snapshot().update!();
  expect(reload).toHaveBeenCalledOnce();
  expect(skipWaiting).not.toHaveBeenCalled();
});

test("PWA-04: the browser's offer to install is kept for our button", () => {
  const { pwa, win } = setUp();
  expect(pwa.snapshot().install).toBeUndefined();
  const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: vi.fn(async () => {}),
  });

  win.dispatchEvent(offer);
  expect(offer.defaultPrevented).toBe(true);
  const install = pwa.snapshot().install;
  expect(install?.kind).toBe("button");
  if (install?.kind === "button") install.install();

  expect(offer.prompt).toHaveBeenCalled();
  // A browser's offer can be used only once.
  expect(pwa.snapshot().install).toBeUndefined();
});

test("PWA-04: nothing is suggested once Spar is installed", () => {
  const { pwa, win } = setUp();
  win.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true }));

  win.dispatchEvent(new Event("appinstalled"));

  expect(pwa.snapshot().install).toBeUndefined();
});

test.each([
  ["an iPhone", { userAgent: IPHONE }, "ios"],
  ["an iPad", { userAgent: IPAD, touchPoints: 5 }, "ios"],
  ["a Mac", { userAgent: IPAD }, undefined],
  ["an installed iPhone app", { userAgent: IPHONE, standalone: true }, undefined],
])("PWA-04: on %s", (_, device, kind) => {
  expect(setUp(device).pwa.snapshot().install?.kind).toBe(kind);
});
