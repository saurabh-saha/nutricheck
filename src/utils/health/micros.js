// The vitamin and mineral rings on Nutrition: one ring per goal, report-driven ones first. Values are AI estimates of each food and only count
// foods that have them; nothing is invented. Sodium is a limit; the rest are goals. Pure.
import { MICROS, microTargets } from "./targets.js";
import { dayExtra, limitState, goalState } from "../nutrientExtras.js";
import { ringSupplement } from "./supplementTracker.js";

export const ABBR = { iron: "Fe", calcium: "Ca", vitaminD: "D", vitaminB12: "B12", vitaminC: "C", potassium: "K", sodium: "Na", magnesium: "Mg", zinc: "Zn" };

/** Rings in order: the ones the report raised first (marked), then the standard order. */
export function microRings({ entries, sex, markers, supplements = [], date = null }) {
  const targets = microTargets({ sex }, markers);
  const rings = targets.map((m) => {
    const ex = dayExtra(entries, m.key);
    const limit = Boolean(m.cap);
    const st = limit ? limitState(ex.value, m.target) : goalState(ex.value, m.target);
    // Ticked supplements add a separate, lighter segment after the food (goals only: a limit like sodium is about food).
    const supp = !limit && date ? ringSupplement(supplements, m.key, m.unit, date) : 0;
    const suppPct = supp > 0 && m.target > 0 ? Math.min(100 - (ex.state === "none" ? 0 : st.pct), Math.round((supp / m.target) * 100)) : 0;
    return {
      id: m.key, key: m.key, label: m.label, abbr: ABBR[m.key], unit: m.unit, kind: limit ? "limit" : "goal", value: ex.value, target: m.target,
      state: ex.state, missing: ex.missing, total: ex.total, pct: st.pct, level: st.level, reason: m.raisedBecause || null, raised: Boolean(m.raisedBecause), extraKey: m.key, tag: m.tag, supp, suppPct, reachedWithSupp: !limit && supp > 0 && (ex.value + supp) >= m.target,
    };
  });
  const order = MICROS.map((m) => m.key);
  return [...rings.filter((r) => r.raised), ...rings.filter((r) => !r.raised)].sort((a, b) => (a.raised === b.raised ? 0 : a.raised ? -1 : 1) || order.indexOf(a.key) - order.indexOf(b.key));
}

/** Is a ring "reached" (a goal at 100% or more) or "within its limit" (sodium not over)? Unknown rings are neither. */
export const ringOk = (r) => (r.state !== "none" && (r.kind === "limit" ? r.level !== "over" : r.level === "met")) || Boolean(r.reachedWithSupp);

/** The one line under the header: "Log food to start", "Not estimated yet", or "3 of 9 reached or within limit so far". */
export function ringSummary(rings, entryCount) {
  if (!entryCount) return "Log food to start";
  if (rings.every((r) => r.state === "none") && !rings.some((r) => r.supp > 0)) return "Not estimated yet";
  return `${rings.filter(ringOk).length} of ${rings.length} reached or within limit so far${rings.some((r) => r.supp > 0) ? " · + supplements" : ""}`;
}
