// The small health tiles under the calorie ring: Sugar and Saturated fat (limits), Omega-3 (goal) and one vitamin or mineral goal chosen
// from the report. Pure. Values are AI estimates and only count foods that have them; a vitamin or mineral has no intake data yet.
import { dayExtra, extraTargets, limitState, goalState, extraOf, EXTRA_INFO, MICRO_KEYS } from "../nutrientExtras.js";
import { microTargets } from "./targets.js";
import { supplementShare } from "./supplementTracker.js";
import { PLANT_OMEGA3_FOODS } from "../../data/plantOmega3.js";
import { FOODS } from "../../data/calorieFoods.js";
import { tagsOfEntry } from "./foodTags.js";
import { inSentence } from "./markers.js";
import { COPY } from "./copy.js";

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
export function tilesFor({ entries, calories, sex, markers, supplements = [], date = null }) {
  const nameOf = (m) => inSentence(m.name);
  const targets = extraTargets({ calories, sex, markers, nameOf });
  const tiles = ["sugar", "saturatedFat", "omega3"].map((k) => {
    const info = EXTRA_INFO[k], ex = dayExtra(entries, k), target = targets[k].amount;
    const st = info.kind === "limit" ? limitState(ex.value, target) : goalState(ex.value, target);
    const epa = k === "omega3" ? dayExtra(entries, "epaDha") : null;
    return { epa, id: k, label: info.label, kind: info.kind, unit: "g", value: ex.value, target, state: ex.state, missing: ex.missing, total: ex.total, pct: st.pct, level: st.level, reason: targets[k].reason, extraKey: k };
  });
  const pick = microChoice(markers);
  if (pick) {
    const micro = microTargets({ sex }, markers).find((m) => m.key === pick.microKey);
    if (micro) {
      const reason = micro.raisedBecause || COPY.reason.micro();
      if (micro.key === "vitaminD") {
        // Vitamin D from food is estimated like the others (µg). Other vitamins and minerals have no intake data yet.
        const ex = dayExtra(entries, "vitaminD"), st = goalState(ex.value, micro.target);
        const supp = date ? supplementShare(supplements, "vitaminD", micro.unit, date) : 0;
        const foodPct = ex.state === "none" ? 0 : st.pct;
        const suppPct = supp > 0 && micro.target > 0 ? Math.max(0, Math.min(100 - foodPct, Math.round((supp / micro.target) * 100))) : 0;
        tiles.push({ supp, suppPct, covered: supp > 0 && supp >= micro.target, id: "vitaminD", label: micro.label, kind: "goal", unit: micro.unit, value: ex.value, target: micro.target, state: ex.state, missing: ex.missing, total: ex.total, pct: st.pct, level: st.level, reason, extraKey: "vitaminD", tag: micro.tag });
      } else tiles.push({ id: micro.key, label: micro.label, kind: "goal", unit: micro.unit, value: 0, target: micro.target, state: "none", missing: 0, total: 0, pct: 0, level: "under", reason, micro: true, tag: micro.tag });
    }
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

/** The foods to suggest from a tile, as a card the Suggestions list understands, and how to sort them. */
export function tileCard(tile, mode = "ala") {
  if (tile.id === "omega3" && mode === "fish") return { id: "tile-epadha", title: "Fish omega-3", focus: ["fishOmega3"], easeOff: [], notes: [], reasons: [], by: "epaDha" };
  const cards = {
    sugar: { focus: ["lowGI", "fibre"], easeOff: ["addedSugar", "highGI"], by: "sugar" },
    saturatedFat: { focus: ["fibre", "protein"], easeOff: ["satFat", "fried"], by: "satFat" },
    omega3: { focus: ["ala"], easeOff: [], by: "omega3", foods: [...FOODS, ...PLANT_OMEGA3_FOODS] },
    vitaminD: { focus: ["vitD"], easeOff: [], by: "vitaminD" },
  };
  const c = cards[tile.id] || { focus: tile.tag ? [tile.tag] : [], easeOff: [], by: MICRO_KEYS.includes(tile.id) ? tile.id : "fit" };
  return { id: `tile-${tile.id}`, title: tile.label, focus: c.focus, easeOff: c.easeOff, notes: [], reasons: [], by: c.by, ...(c.foods ? { foods: c.foods } : {}) };
}

const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString();
const word = (t) => (t.kind === "limit" ? "under" : "goal");
/**
 * What a tile says about the day's food: a real "0 / under 50 g" when nothing is logged, "N not estimated yet" when foods are logged
 * without estimates, the sum with "N not estimated" when only some have them, and "Not tracked yet" for a vitamin we have no intake data for.
 */
export function tileText(t) {
  if (t.covered) return `Covered by supplement · goal ${fmt(t.target)} ${t.unit}`;
  if (t.supp > 0 && t.state !== "none") return `${fmt(t.value + t.supp)} / ${word(t)} ${fmt(t.target)} ${t.unit} with supplement`;
  if (t.micro) return `Not tracked yet · goal ${fmt(t.target)} ${t.unit}`;
  if (t.state === "none") return `${t.missing} not estimated yet · ${word(t)} ${fmt(t.target)} ${t.unit}`;
  return `${fmt(t.value)} / ${word(t)} ${fmt(t.target)} ${t.unit}${t.state === "partial" ? ` · ${t.missing} not estimated` : ""}`;
}
