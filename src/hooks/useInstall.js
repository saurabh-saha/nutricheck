import { useEffect, useState, useCallback } from "react";
import { installOffer, isStandalone, isIosSafari, INSTALL_DISMISSED_KEY } from "../utils/install";
import { safeSetItem } from "../utils/safeStorage";
import { track } from "../utils/track";

// The browser fires beforeinstallprompt once, early: keep it for whoever asks later.
let deferred = null;
const listeners = new Set();
const notify = () => listeners.forEach((f) => f());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; notify(); });
  window.addEventListener("appinstalled", () => { deferred = null; notify(); });
}

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

/** { offer: "none"|"prompt"|"ios", install(), dismiss() } for "home" (after the 2nd visit, once) or "settings" (any time). */
export function useInstall(where = "home") {
  const [, tick] = useState(0);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(INSTALL_DISMISSED_KEY) === "1");
  useEffect(() => { const f = () => tick((n) => n + 1); listeners.add(f); return () => listeners.delete(f); }, []);
  const offer = installOffer({ standalone: isStandalone(), ios: isIosSafari(), canPrompt: Boolean(deferred), visitDays: read("visits")?.days || 1, dismissed, where });
  const dismiss = useCallback(() => { try { safeSetItem(INSTALL_DISMISSED_KEY, "1"); } catch { /* storage blocked */ } setDismissed(true); }, []);
  const install = useCallback(async () => {
    if (!deferred) return;
    const e = deferred; deferred = null; notify();
    e.prompt();
    const choice = await e.userChoice.catch(() => null);
    track("install_prompt", { outcome: choice?.outcome || "unknown" });
    dismiss();
  }, [dismiss]);
  return { offer, install, dismiss };
}
