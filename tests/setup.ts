import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom has no matchMedia. Tests get a wide screen unless they say otherwise.
if (typeof window !== "undefined") {
  window.matchMedia = () => ({ matches: true }) as MediaQueryList;
}

// Nor can it open dialogs. This does only what the tests need: the end-to-end
// tests check focus and Escape in real browsers.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
