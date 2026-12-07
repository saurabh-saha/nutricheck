// Three extra nutrients on a food entry: sugar, saturated fat and omega-3 (grams). They are AI-estimated, optional, and unknown unless
// the lookup returned a number: an entry from before they existed, or a food the AI could not estimate, is "unknown", never 0.
// Pure (shared by the browser and the Netlify function).
import { overrideOf } from "./health/targetOverrides.js";
import { COPY } from "./health/copy.js";

export const EXTRA_KEYS = ["sugar", "saturatedFat", "omega3", "vitaminD", "epaDha"];
// Vitamins and minerals, estimated per food like the extras above (mg, vitamin B12 in µg). Shown as rings on Nutrition, not in History.
export const MICRO_KEYS = ["iron", "calcium", "vitaminB12", "vitaminC", "potassium", "sodium", "magnesium", "zinc"];
export const ALL_EXTRA_KEYS = [...EXTRA_KEYS, ...MICRO_KEYS];
export const EXTRA_INFO = {
  sugar: { label: "Sugar", short: "sugar", kind: "limit", unit: "g" },
  saturatedFat: { label: "Saturated fat", short: "sat. fat", kind: "limit", unit: "g" },
  omega3: { label: "Omega-3", short: "omega-3", kind: "goal", unit: "g" },
  vitaminD: { label: "Vitamin D", short: "vit. D", kind: "goal", unit: "µg" }, // micrograms; 1 µg = 40 IU
  epaDha: { label: "EPA + DHA", short: "EPA+DHA", kind: "goal", unit: "mg" }, // fish omega-3, milligrams; separate from omega3 (ALA, grams)
  iron: { label: "Iron", short: "iron", kind: "goal", unit: "mg" },
  calcium: { label: "Calcium", short: "calcium", kind: "goal", unit: "mg" },
  vitaminB12: { label: "Vitamin B12", short: "B12", kind: "goal", unit: "µg" },
  vitaminC: { label: "Vitamin C", short: "vit. C", kind: "goal", unit: "mg" },
  potassium: { label: "Potassium", short: "potassium", kind: "goal", unit: "mg" },
  sodium: { label: "Sodium", short: "sodium", kind: "limit", unit: "mg" },
  magnesium: { label: "Magnesium", short: "magnesium", kind: "goal", unit: "mg" },
  zinc: { label: "Zinc", short: "zinc", kind: "goal", unit: "mg" },
};
const MAX = { epaDha: 5000, sodium: 10000, potassium: 10000, calcium: 10000 }; // per entry; anything above is a misread, not a nutrient value
const MAX_DEFAULT = 500;
const DECIMALS = { epaDha: 0, sodium: 0, potassium: 0, calcium: 0 }; // whole milligrams; the rest keep one decimal

/** A number of grams (rounded to one decimal), or null when it is missing, not a number, negative or absurd. */
export function cleanGrams(v, key = null) {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[^\d.-]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > (MAX[key] ?? MAX_DEFAULT)) return null;
  const d = DECIMALS[key] ?? 1;
  return Math.round(n * 10 ** d) / 10 ** d;
}

/** The lookup's nutrition (or per-100 g) object with the extra fields cleaned: a good number stays, anything else becomes absent (unknown). */
export function cleanExtras(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const out = { ...obj };
  for (const k of ALL_EXTRA_KEYS) {
    const g = cleanGrams(out[k], k);
    if (g === null) delete out[k]; else out[k] = g;
  }
  return out;
}

/** Scale nutrition by a ratio: the usual keys round to whole numbers as before, the extras keep one decimal, unknown stays unknown. */
export const scaleValue = (key, value, ratio) => {
  if (ALL_EXTRA_KEYS.includes(key) && (value === null || value === undefined || value === "")) return value; // unknown must not become 0
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  if (DECIMALS[key] === 0) return Math.round(n * ratio);
  return ALL_EXTRA_KEYS.includes(key) ? Math.round(n * ratio * 10) / 10 : Math.round(n * ratio);
};

/** The grams of one extra on an entry, or null when unknown. */
export const extraOf = (entry, key) => cleanGrams(entry?.nutrition?.[key], key);

/**
 * One day's total for an extra: { value, known, total, state } where state is "none" (no entry has it, so show "not tracked yet"),
 * "partial" (some do: show "partly tracked") or "full". `value` only sums the entries that have it.
 */
export function dayExtra(entries, key) {
  const list = entries || [];
  let value = 0, known = 0;
  for (const e of list) { const g = extraOf(e, key); if (g !== null) { value += g; known += 1; } }
  // Nothing logged is a real zero ("full"); logged foods with no estimate are "none" or "partial".
  const state = list.length === 0 ? "full" : known === 0 ? "none" : known < list.length ? "partial" : "full";
  return { key, value: Math.round(value * 10) / 10, known, total: list.length, missing: list.length - known, state };
}
export const dayExtras = (entries) => Object.fromEntries(ALL_EXTRA_KEYS.map((k) => [k, dayExtra(entries, k)]));

/** Sum several rows (a multi-food meal): an extra is only kept when EVERY included row has it, so a total is never an undercount. */
export function sumExtras(parts) {
  const out = {};
  for (const k of ALL_EXTRA_KEYS) {
    const vals = (parts || []).map((p) => cleanGrams(p?.[k], k));
    if (vals.length && vals.every((v) => v !== null)) out[k] = Math.round(vals.reduce((a, b) => a + b, 0) * 10) / 10;
  }
  return out;
}

// ---- Targets ---------------------------------------------------------------------------------------------------------------------
export const SUGAR_PCT = 0.10; // WHO: free sugars under 10% of energy (we apply it to total sugars, so it is a cautious limit)
export const SATFAT_PCT = 0.10; // WHO / most guidance: saturated fat under 10% of energy
export const SATFAT_PCT_LOWERED = 0.07; // the stricter figure many heart guidelines give when LDL cholesterol is high
// Omega-3 (ALA) adequate intake, US National Academies (NASEM) 2005: 1.6 g/day men, 1.1 g/day women. Fish-derived EPA and DHA are a
// separate thing and are not part of this goal. Unknown sex uses the men's figure, like the other reference targets.
export const OMEGA3_AI = { male: 1.6, female: 1.1 };

const lowerBy = (markers) => (markers || []).find((m) => ["ldl", "non_hdl", "total_cholesterol"].includes(m.key) && m.flag === "high" || (["ldl", "non_hdl", "total_cholesterol"].includes(m.key) && m.high != null && m.value > m.high)) || null;

/**
 * Daily limits and goals for the extras from the person's calories, sex and report.
 * -> { sugar: { amount, reason }, saturatedFat: { amount, reason }, omega3: { amount, reason } } (grams)
 */
export function extraTargets({ calories = 2000, sex = null, markers = [], nameOf = (m) => m.name, overrides = null } = {}) {
  const high = lowerBy(markers);
  const satPct = high ? SATFAT_PCT_LOWERED : SATFAT_PCT;
  const omega3 = sex === "female" ? OMEGA3_AI.female : OMEGA3_AI.male;
  const base = {
    sugar: { amount: Math.round((calories * SUGAR_PCT) / 4), reason: COPY.reason.sugar() },
    saturatedFat: { amount: Math.round((calories * satPct) / 9), reason: high ? COPY.reason.saturatedFatLowered(nameOf(high)) : COPY.reason.saturatedFat(), lowered: Boolean(high) },
    omega3: { amount: omega3, reason: COPY.reason.omega3(omega3) },
  };
  // The person's own edit wins; `suggested` stays the report-adjusted number so "Reset to suggested" has something to go back to.
  for (const k of Object.keys(base)) {
    const o = overrideOf(k, overrides);
    base[k] = { ...base[k], suggested: base[k].amount, edited: o !== null && o !== base[k].amount, amount: o ?? base[k].amount };
  }
  return base;
}

/** How a day stands against its limit or goal. limit: "ok" under 80%, "near" 80-100% (amber), "over" past it (red). goal: its fraction, capped. */
export function limitState(value, limit) {
  if (!(limit > 0)) return { pct: 0, level: "ok" };
  const r = value / limit;
  return { pct: Math.min(100, Math.round(r * 100)), level: r > 1 ? "over" : r >= 0.8 ? "near" : "ok" };
}
export const goalState = (value, goal) => ({ pct: goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0, level: goal > 0 && value >= goal ? "met" : "under" });

/** Food-flag tags from real per-entry numbers, when present (so "Go easy" and "Helps" follow the entry, not just its name). */
export function tagsFromExtras(entry) {
  const sat = extraOf(entry, "saturatedFat"), sug = extraOf(entry, "sugar"), om = extraOf(entry, "omega3");
  return { satFat: sat === null ? null : sat >= 5, addedSugar: sug === null ? null : sug >= 10, omega3: om === null ? null : om >= 0.5 };
}
