// "Install app": what to offer. Pure. The browser event itself is kept by hooks/useInstall.js.
export const INSTALL_DISMISSED_KEY = "nutricheck-install-dismissed"; // kept across logout (a device choice, see deviceData KEEP_LOCAL_KEYS)

export const isStandalone = (win = globalThis.window) => Boolean(win?.matchMedia?.("(display-mode: standalone)")?.matches || win?.navigator?.standalone === true);

/** iPhone/iPad Safari (the only browsers there that can add to the Home Screen from Share). */
export const isIosSafari = (ua = globalThis.navigator?.userAgent || "", maxTouch = globalThis.navigator?.maxTouchPoints || 0) => {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouch > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
};

/**
 * -> "none" | "prompt" (the browser can show its install dialog) | "ios" (show the Share, Add to Home Screen hint).
 *   Settings always offers it when it can be installed; the Home card only after the second visit day and never once dismissed.
 */
export function installOffer({ standalone, ios, canPrompt, visitDays = 1, dismissed = false, where = "home" }) {
  if (standalone) return "none";
  const kind = canPrompt ? "prompt" : ios ? "ios" : "none";
  if (kind === "none") return "none";
  if (where === "home" && (dismissed || visitDays < 2)) return "none";
  return kind;
}
