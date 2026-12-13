// "Hide this alert" / "Hide this suggestion" on the Nutrition "Needs attention" card. Per device (localStorage), the same for
// guests and signed-in people. Hiding only changes what the card shows: totals and the Home numbers are never touched.
import { safeSetItem } from "./safeStorage.js";

export const HIDES_KEY = "missHides";
export const ALERT_HIDE_DAYS = 3;
export const FIX_HIDE_DAYS = 7;
const DAY = 86400000;

// A suggestion is the same one tomorrow if it is the same food at the same meal.
export const fixId = (f) => `${String(f?.name ?? "").trim().toLowerCase()}|${f?.meal ?? ""}`;
// The AI may tag a fix with the nutrient it is for; untagged fixes belong to every alert.
export const fixNutrient = (f) => f?.key ?? f?.nutrient ?? null;

const empty = () => ({ alerts: {}, fixes: {} });
const live = (obj, now) => Object.fromEntries(Object.entries(obj && typeof obj === "object" ? obj : {}).filter(([, until]) => Number(until) > now));

/** Reads the hides, dropping anything that has expired. Never throws. */
export function readHides(now = Date.now(), storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(HIDES_KEY) || "null");
    if (!raw) return empty();
    return { alerts: live(raw.alerts, now), fixes: live(raw.fixes, now) };
  } catch { return empty(); }
}

/** Writes the hides (expired entries are cleaned out on the way). Returns what it stored. */
export function writeHides(hides, now = Date.now(), storage = globalThis.localStorage) {
  const clean = { alerts: live(hides.alerts, now), fixes: live(hides.fixes, now) };
  try {
    if (!Object.keys(clean.alerts).length && !Object.keys(clean.fixes).length) storage.removeItem(HIDES_KEY);
    else safeSetItem(HIDES_KEY, JSON.stringify(clean), storage);
  } catch { /* private mode / full: the hide lasts until reload */ }
  return clean;
}

export const hideAlert = (hides, key, now = Date.now()) => ({ ...hides, alerts: { ...hides.alerts, [key]: now + ALERT_HIDE_DAYS * DAY } });
export const hideFix = (hides, fix, now = Date.now()) => ({ ...hides, fixes: { ...hides.fixes, [fixId(fix)]: now + FIX_HIDE_DAYS * DAY } });
export const showAll = () => empty();

/**
 * What the card shows now. `shown` = alerts and fixes left; `hiddenCount` = how many the person hid (an alert counts one,
 * a suggestion counts one; fixes that are hidden only because their alert is hidden are not counted twice).
 */
export function applyHides(misses, fixes, hides, now = Date.now()) {
  const alertHidden = (k) => Number(hides.alerts[k]) > now;
  const fixHidden = (f) => Number(hides.fixes[fixId(f)]) > now;
  const visibleMisses = misses.filter((m) => !alertHidden(m.key));
  const hiddenAlerts = misses.length - visibleMisses.length;
  const visibleKeys = new Set(visibleMisses.map((m) => m.key));
  let hiddenFixes = 0;
  const visibleFixes = fixes.filter((f) => {
    const nutrient = fixNutrient(f);
    const forHiddenAlert = nutrient ? !visibleKeys.has(nutrient) : visibleMisses.length === 0;
    if (forHiddenAlert) return false;
    if (fixHidden(f)) { hiddenFixes += 1; return false; }
    return true;
  });
  return { misses: visibleMisses, fixes: visibleFixes, hiddenCount: hiddenAlerts + hiddenFixes };
}
