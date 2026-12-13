// Which groups on the Goals page the person opened or closed (F-728). Collapsed is the default, so only explicit choices are stored:
// { onTrack: true } = opened, { onTrack: false } = closed on purpose. Per device, per group; display only.
import { safeSetItem } from "./safeStorage.js";

export const GROUP_OPEN_KEY = "goalGroupsOpen";

export function readGroupChoices(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(GROUP_OPEN_KEY) || "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "boolean"));
  } catch { return {}; }
}
export function writeGroupChoices(map, storage = globalThis.localStorage) {
  const clean = Object.fromEntries(Object.entries(map).filter(([, v]) => typeof v === "boolean"));
  try { safeSetItem(GROUP_OPEN_KEY, JSON.stringify(clean), storage); } catch { /* private mode: lasts until reload */ }
  return clean;
}
export const isGroupOpen = (choices, key) => choices[key] === true;

/** One muted line under a collapsed heading: the goal names (the page truncates it with an ellipsis). */
export const groupSummary = (rows) => rows.map(({ goal }) => goal.label).join(", ");
/** The group that holds a goal id (from #id or ?goal=id), or null. */
export const groupOfGoal = (groups, id) => (id ? groups.find((g) => g.rows.some((r) => r.goal.id === id))?.key ?? null : null);
