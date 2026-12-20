import { useState } from "react";
import type { PwaState } from "./pwa";
import "./prompts.css";

const DISMISSED = "spar.install-dismissed";

/** Suggests installing, until told not to (PWA-04). */
export function InstallSuggestion({
  install,
  onDismiss,
}: {
  install: NonNullable<PwaState["install"]>;
  onDismiss: () => void;
}) {
  const [dismissed, setDismissed] = useState(wasDismissed);
  if (dismissed) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED, "yes");
    } catch (error) {
      console.warn("Couldn't remember that", error);
    }
    setDismissed(true);
    onDismiss();
  }

  return (
    <section className="prompt" aria-label="Install Spar">
      {install.kind === "ios" ? (
        <>
          <p>To install Spar and keep your saved games safe, tap Share, then Add to Home Screen.</p>
          <p>
            The installed app starts with no games. To bring yours, save a backup in Settings here,
            then restore it there.
          </p>
        </>
      ) : (
        <>
          <p>
            Install Spar to keep your saved games safe. It&apos;s a good idea to save a backup in
            Settings too.
          </p>
          <button type="button" onClick={install.install}>
            Install
          </button>
        </>
      )}
      <button type="button" onClick={dismiss}>
        Don&apos;t show again
      </button>
    </section>
  );
}

// Storage can be turned off, and then asking again is the worst of it.
function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED) !== null;
  } catch {
    return false;
  }
}
