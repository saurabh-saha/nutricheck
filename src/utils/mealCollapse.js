// Which meal sections on the Nutrition page the person has opened or closed. Collapsed is the default (F-701b), so only explicit
// choices are stored: { lunch: true } = opened, { lunch: false } = closed on purpose; a meal with no entry is collapsed. Per device
// (localStorage), per meal, the same for guests and signed-in people; a new day does not reset it. Display only: totals, History and Home never read it.
import { safeSetItem } from "./safeStorage.js";

export const EXPAND_KEY = "mealExpanded";

/** The explicit choices: { breakfast: true, snack: false, ... }. Never throws. */
export function readChoices(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(EXPAND_KEY) || "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "boolean"));
  } catch { return {}; }
}

export function writeChoices(map, storage = globalThis.localStorage) {
  const clean = Object.fromEntries(Object.entries(map).filter(([, v]) => typeof v === "boolean"));
  try {
    if (Object.keys(clean).length) safeSetItem(EXPAND_KEY, JSON.stringify(clean), storage);
    else storage.removeItem(EXPAND_KEY);
  } catch { /* private mode / full: it lasts until reload */ }
  return clean;
}

/** Is this meal open? Only when the person opened it. */
export const isOpen = (choices, key) => choices[key] === true;

export const countText = (n) => `${n} ${n === 1 ? "item" : "items"}`;
