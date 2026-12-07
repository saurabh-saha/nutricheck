// The small health tiles under the calorie ring: Sugar and Saturated fat (limits), Omega-3 (goal) and one vitamin or mineral goal chosen
// from the report. Pure. Values are AI estimates and only count foods that have them; a vitamin or mineral has no intake data yet.
import { dayExtra, extraTargets, limitState, goalState, extraOf, EXTRA_INFO } from "../nutrientExtras.js";
import { microTargets } from "./targets.js";
import { tagsOfEntry } from "./foodTags.js";
import { inSentence } from "./markers.js";

export const TILE_TITLE = "Suggested from your lab report (estimate)";

// Which low result makes which vitamin or mineral the fourth tile, in this order (vitamin D first).
const MICRO_ORDER = [["vitamin_d", "vitaminD"], ["vitamin_b12", "vitaminB12"], ["ferritin", "iron"], ["iron", "iron"], ["hemoglobin", "iron"]];

const isLow = (m) => m && (m.flag === "low" || (m.low != null && m.value < m.low));

/** The vitamin or mineral to show as the fourth tile, or null when nothing in the report is low. */
export function microChoice(markers) {
  for (const [markerKey, microKey] of MICRO_ORDER) {
    const m = (markers || []).find((x) => x.key === markerKey);
    if (isLow(m)) return { microKey, marker: m };
  }
  return null;
}

/**
 * -> tiles [{ id, label, kind: "limit"|"goal", unit, value, target, state: "none"|"partial"|"full", pct, level, reason, extraKey?, micro? }].
 * Nothing before a report exists (the caller does not render them), so `markers` is expected to be non-empty.
 */
export function tilesFor({ entries, calories, sex, markers }) {
  const nameOf = (m) => inSentence(m.name);
  const targets = extraTargets({ calories, sex, markers, nameOf });
  const tiles = ["sugar", "saturatedFat", "omega3"].map((k) => {
    const info = EXTRA_INFO[k], ex = dayExtra(entries, k), target = targets[k].amount;
    const st = info.kind === "limit" ? limitState(ex.value, target) : goalState(ex.value, target);
    return { id: k, label: info.label, kind: info.kind, unit: "g", value: ex.value, target, state: ex.state, pct: st.pct, level: st.level, reason: targets[k].reason, extraKey: k };
  });
  const pick = microChoice(markers);
  if (pick) {
    const micro = microTargets({ sex }, markers).find((m) => m.key === pick.microKey);
    if (micro) tiles.push({ id: micro.key, label: micro.label, kind: "goal", unit: micro.unit, value: 0, target: micro.target, state: "none", pct: 0, level: "under", reason: micro.raisedBecause ? `${micro.raisedBecause}.` : "A general reference intake.", micro: true, tag: micro.tag });
  }
  return tiles;
}

/** For the tile's sheet: which foods contributed, largest first, and how many foods have no estimate. */
export function contributions(entries, key) {
  const known = [], unknown = [];
  for (const e of entries || []) {
    const g = extraOf(e, key);
    (g === null ? unknown : known).push({ dish: e.dish, grams: g });
  }
  known.sort((a, b) => b.grams - a.grams);
  return { known, unknownCount: unknown.length };
}

/** Logged foods that are good sources of a vitamin or mineral (by food class, not amounts). */
export const sourcesToday = (entries, tag) => (tag ? (entries || []).filter((e) => tagsOfEntry(e).includes(tag)).map((e) => e.dish) : []);
