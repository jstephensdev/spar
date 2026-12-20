import type { PwaState } from "./pwa";
import "./prompts.css";

/** Offers installing, in Settings (PWA-04). */
export function InstallSuggestion({ install }: { install: NonNullable<PwaState["install"]> }) {
  return (
    <section className="prompt" aria-label="Install Spar">
      {install.kind === "ios" ? (
        <p>To install Spar as an app that works offline, tap Share, then Add to Home Screen.</p>
      ) : (
        <>
          <p>
            Spar can be installed to feel more like an app, with its own icon and window. It also
            works offline, but it&apos;s still a website, not a native app.
          </p>
          <button type="button" onClick={install.install}>
            Install
          </button>
        </>
      )}
    </section>
  );
}
