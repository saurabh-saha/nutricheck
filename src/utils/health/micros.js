// The vitamin and mineral rings on Nutrition: one ring per goal, report-driven ones first. Values are AI estimates of each food and only count
// foods that have them; nothing is invented. Sodium is a limit; the rest are goals. Pure.
import { MICROS, microTargets } from "./targets.js";
import { dayExtra, limitState, goalState } from "../nutrientExtras.js";
import { ringSupplement } from "./supplementTracker.js";

export const ABBR = { iron: "Fe", calcium: "Ca", vitaminD: "D", vitaminB12: "B12", vitaminC: "C", potassium: "K", sodium: "Na", magnesium: "Mg", zinc: "Zn" };

/**
 * The vitamin and mineral entries in order: the ones the report raised first (marked), then the standard order. Each carries the food figure,
 * what ticked supplements add (`supp`, a day's share of the doses that cover it), the two stacked segments (`pct` food, `suppPct` supplement),
 * `covered` (supplements alone reach the goal: a calm state, never "over"), `hasData` and a plain `status`.
 */
export function microRings({ entries, sex, markers, supplements = [], date = null }) {
  const targets = microTargets({ sex }, markers);
  const rings = targets.map((m) => {
    const ex = dayExtra(entries, m.key);
    const limit = Boolean(m.cap);
    const st = limit ? limitState(ex.value, m.target) : goalState(ex.value, m.target);
    // Ticked supplements add a separate, lighter segment after the food (goals only: a limit like sodium is about food).
    const supp = !limit && date ? ringSupplement(supplements, m.key, m.unit, date) : 0;
    const foodKnown = ex.state !== "none" && ex.total > 0; // foods logged, and at least some have an estimate
    const foodPct = foodKnown ? st.pct : 0;
    const suppPct = supp > 0 && m.target > 0 ? Math.max(0, Math.min(100 - foodPct, Math.round((supp / m.target) * 100))) : 0;
    const covered = !limit && supp > 0 && supp >= m.target;
    const total = ex.value + supp;
    const hasData = foodKnown || supp > 0;
    const status = !hasData ? "none" : limit ? (st.level === "over" ? "over" : "ok") : (covered || total >= m.target * 0.8 ? "ontrack" : "low");
    return {
      id: m.key, key: m.key, label: m.label, abbr: ABBR[m.key], unit: m.unit, kind: limit ? "limit" : "goal", value: ex.value, target: m.target,
      state: ex.state, missing: ex.missing, total: ex.total, pct: st.pct, level: st.level, reason: m.raisedBecause || null, raised: Boolean(m.raisedBecause), extraKey: m.key, tag: m.tag,
      supp, suppPct, covered, reachedWithSupp: !limit && supp > 0 && total >= m.target, hasData, status, sum: total,
    };
  });
  const order = MICROS.map((m) => m.key);
  return [...rings.filter((r) => r.raised), ...rings.filter((r) => !r.raised)].sort((a, b) => (a.raised === b.raised ? 0 : a.raised ? -1 : 1) || order.indexOf(a.key) - order.indexOf(b.key));
}

/** Is a ring "reached" (a goal at 100% or more, with supplements counted) or "within its limit" (sodium not over)? Unknown rings are neither. */
export const ringOk = (r) => (r.state !== "none" && (r.kind === "limit" ? r.level !== "over" : r.level === "met")) || Boolean(r.reachedWithSupp);

// How far a tile is from its target, for ordering: a limit that is over comes first, a goal with the biggest gap next; a limit within its cap is no gap.
const gap = (r) => (r.kind === "limit" ? (r.status === "over" ? 1.5 : 0) : r.target > 0 ? 1 - Math.min(1, r.sum / r.target) : 0);

/**
 * What the Vitamins & minerals card shows: `shown` (nutrients with data, or raised by the report, the furthest from target first), `rest`
 * (behind "Show all N") and `empty` (nothing logged today: one line and a button, no empty tiles). Vitamin D is left out when its tile is
 * already in the row above (`hideVitaminD`), so it never appears twice.
 */
export function vitaminTiles(rings, { entryCount = 0, hideVitaminD = false } = {}) {
  const list = hideVitaminD ? rings.filter((r) => r.key !== "vitaminD") : rings;
  const empty = !entryCount && !list.some((r) => r.supp > 0);
  const wanted = (r) => r.hasData || r.raised;
  const shown = list.filter(wanted).sort((a, b) => (a.raised === b.raised ? 0 : a.raised ? -1 : 1) || gap(b) - gap(a));
  return { shown: empty ? [] : shown, rest: empty ? list : list.filter((r) => !wanted(r)), empty };
}

/** The line under the header: "Log food to start", "Not estimated yet", or "3 on track · 2 low" (+ " · + supplements" when some count). */
export function ringSummary(rings, entryCount) {
  const withSupp = rings.some((r) => r.supp > 0);
  if (!entryCount && !withSupp) return "Log food to start";
  if (rings.every((r) => r.status === "none")) return "Not estimated yet";
  const n = (st) => rings.filter((r) => r.status === st).length;
  const parts = [[n("ontrack") + n("ok"), "on track"], [n("low"), "low"], [n("over"), "over limit"]].filter(([c]) => c > 0).map(([c, w]) => `${c} ${w}`);
  return `${parts.join(" · ")}${withSupp ? " · + supplements" : ""}`;
}
