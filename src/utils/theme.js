// Light or dark on a first visit follows the phone or computer; a choice made in Settings is kept; with no signal, dark.
export const THEME_KEY = "nutricheck-theme";

/** saved: "dark" | "light" | null.  os: { dark: boolean, light: boolean } (what prefers-color-scheme says). -> true for dark. */
export function initialIsDark(saved, os = {}) {
  if (saved === "light") return false;
  if (saved === "dark") return true;
  if (os.light && !os.dark) return false;
  return true;
}

export function readInitialIsDark(storage = globalThis.localStorage, win = globalThis.window) {
  let saved = null;
  try { saved = storage.getItem(THEME_KEY); } catch { /* blocked */ }
  const q = (s) => Boolean(win?.matchMedia?.(s)?.matches);
  return initialIsDark(saved, { dark: q("(prefers-color-scheme: dark)"), light: q("(prefers-color-scheme: light)") });
}
