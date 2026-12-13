// The one place the app writes to localStorage. A full device (QuotaExceededError) must be said out loud: otherwise a glass of
// water, a meal or a goal looks saved and is gone on reload. Existing data is never touched: a failed setItem changes nothing.
// The error is re-thrown, so callers that already handle it (private mode) behave exactly as before.
import { toast } from "../hooks/use-toast";

export const isQuotaError = (e) => Boolean(e) && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014);
export const STORAGE_FULL = { title: "Your device storage is full", description: "This was not saved. Free some space (clear browser data you don't need) and try again.", variant: "destructive" };

let lastShown = 0;
export function safeSetItem(key, value, storage = globalThis.localStorage) {
  try {
    storage.setItem(key, value);
  } catch (e) {
    if (isQuotaError(e) && Date.now() - lastShown > 3000) { lastShown = Date.now(); try { toast(STORAGE_FULL); } catch { /* no toaster yet */ } }
    throw e;
  }
}
