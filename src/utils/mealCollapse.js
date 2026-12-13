// Which meal sections on the Nutrition page are collapsed. Per device (localStorage), per meal, the same for guests and
// signed-in people; a new day does not reset it. Display only: totals, History and Home never read it.
import { safeSetItem } from "./safeStorage.js";

export const COLLAPSE_KEY = "mealCollapsed";

/** { breakfast: true, ... } for the collapsed meals. Never throws. */
export function readCollapsed(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(COLLAPSE_KEY) || "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => v === true));
  } catch { return {}; }
}

export function writeCollapsed(map, storage = globalThis.localStorage) {
  const clean = Object.fromEntries(Object.entries(map).filter(([, v]) => v === true));
  try {
    if (Object.keys(clean).length) safeSetItem(COLLAPSE_KEY, JSON.stringify(clean), storage);
    else storage.removeItem(COLLAPSE_KEY);
  } catch { /* private mode / full: it lasts until reload */ }
  return clean;
}

export const countText = (n) => `${n} ${n === 1 ? "item" : "items"}`;
