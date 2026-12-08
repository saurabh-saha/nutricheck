// The last supplement list this tab loaded, in memory only (nothing stored on the device), so the Nutrition tab badge does not re-read Firestore
// on every page. The supplement hook updates it after every load or tick; the badge listens.
let list = null;
let at = 0;
const listeners = new Set();
export const FRESH_MS = 5 * 60 * 1000;
export const getSupplementCache = () => list;
export const isFresh = (now = Date.now()) => list !== null && now - at < FRESH_MS;
export function setSupplementCache(next, now = Date.now()) { list = Array.isArray(next) ? next : null; at = now; listeners.forEach((fn) => fn(list)); }
export const clearSupplementCache = () => { list = null; at = 0; listeners.forEach((fn) => fn(list)); };
export const onSupplementCache = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
