// The "More" nutrients on the weekly chart: the options, their goal or limit (the same targets as everywhere else), the seven days of values
// (a day with no estimate is unknown, never 0), and the supplements taken that day as a separate segment. Pure.
import { dayExtra, extraTargets, EXTRA_INFO } from "../nutrientExtras.js";
import { microTargets } from "./targets.js";
import { convertDose, NUTRIENTS } from "./supplements.js";

export const MORE_GROUPS = [
  { label: "Fats and sugar", keys: ["sugar", "saturatedFat", "omega3", "epaDha"] },
  { label: "Vitamins", keys: ["vitaminD", "vitaminB12", "vitaminC"] },
  { label: "Minerals", keys: ["iron", "calcium", "potassium", "sodium", "magnesium", "zinc"] },
];
export const MORE_KEYS = MORE_GROUPS.flatMap((g) => g.keys);
export const EPADHA_GOAL_MG = 250; // the low end of "about 250 to 500 mg a day" (general guidance for healthy adults)
const SESSION_KEY = "nutricheck-week-metric"; // the last nutrient chosen, for this session only
export const rememberMetric = (k, st = globalThis.sessionStorage) => { try { st?.setItem(SESSION_KEY, k); } catch { /* private mode */ } };
export const rememberedMetric = (st = globalThis.sessionStorage) => { try { const k = st?.getItem(SESSION_KEY); return k === "calories" || ["protein", "carbs", "fat", "fiber"].includes(k) || MORE_KEYS.includes(k) ? k : null; } catch { return null; } };

// Which supplement nutrient counts toward each chart nutrient (omega-3 capsules are EPA + DHA, so they go on the fish chart, not on ALA).
const SUPP = { vitaminD: "vitaminD", vitaminB12: "b12", iron: "iron", calcium: "calcium", magnesium: "magnesium", zinc: "zinc", vitaminC: "vitaminC", epaDha: "omega3" };

/** { key, label, unit, kind: "limit" | "goal", target } for a chart nutrient: the same target Goals and the tiles use. */
export function metricInfo(key, { calories = 2000, sex = null, markers = [], nameOf } = {}) {
  const info = EXTRA_INFO[key];
  const base = { key, label: info.label, unit: info.unit, kind: info.kind };
  if (key === "sugar" || key === "saturatedFat" || key === "omega3") return { ...base, target: extraTargets({ calories, sex, markers, nameOf })[key].amount };
  if (key === "epaDha") return { ...base, target: EPADHA_GOAL_MG };
  const m = microTargets({ sex }, markers).find((x) => x.key === key);
  return { ...base, kind: m.cap ? "limit" : "goal", target: m.target };
}

/** Supplement amount taken on a date for a chart nutrient, in the chart's unit (a supplement ticked as taken that day). */
export function supplementOn(supplements, key, date, unit) {
  const nutrient = SUPP[key];
  if (!nutrient) return 0;
  let total = 0;
  for (const s of supplements || []) {
    if (s.nutrient !== nutrient || !s.taken?.[date]) continue;
    const v = convertDose(s.dose.amount, s.dose.unit, unit, nutrient);
    if (v !== null) total += v;
  }
  return Math.round(total * 100) / 100;
}

/**
 * The week for one nutrient: [{ date, value (null = unknown), partial, supplement }], the average of the known days, how many days have foods
 * without estimates (`missingDays`), and the info (unit, goal or limit).
 */
export function weekSeries(key, { history, dates, supplements = [], ...ctx }) {
  const info = metricInfo(key, ctx);
  const days = dates.map((date) => {
    const entries = (history || []).filter((e) => e.date === date);
    const ex = dayExtra(entries, key);
    const unknown = entries.length === 0 || ex.state === "none";
    return { date, value: unknown ? null : ex.value, partial: ex.state === "partial", missing: ex.missing, supplement: supplementOn(supplements, key, date, info.unit) };
  });
  const known = days.filter((d) => d.value !== null);
  const avg = known.length ? Math.round((known.reduce((a, d) => a + d.value, 0) / known.length) * 10) / 10 : 0;
  const missingDays = dates.filter((date) => (history || []).some((e) => e.date === date) && days.find((d) => d.date === date).value === null).length;
  return { info, days, avg, missingDays };
}
export { NUTRIENTS };
