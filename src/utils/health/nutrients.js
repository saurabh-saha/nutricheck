// What a day of food shows for macros and micros, without inventing numbers.
// Entries carry protein, carbs, fat and fibre today. Sugar and the micros are only counted if an entry has a real number for them.
import { MICROS, MACROS } from "./targets.js";
import { tagsOfName } from "./foodTags.js";

const numberOf = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") { const n = parseFloat(v.replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : null; }
  return null;
};

/** For each macro and micro: { key, value, known, from, of }. `known` is false when no logged food had a number for it. */
export function dayNutrients(entries) {
  const list = entries || [];
  const row = (n) => {
    let value = 0, from = 0;
    for (const e of list) {
      const v = numberOf(e.nutrition?.[n.key]);
      if (v != null) { value += v; from += 1; }
    }
    return { key: n.key, value, known: from > 0, from, of: list.length };
  };
  return { macros: MACROS.map(row), micros: MICROS.map(row) };
}

/** Logged foods that are good sources of each micro, by food class: { iron: ["1 bowl of rajma curry"], … } (qualitative, not amounts). */
export function sourcesToday(entries) {
  const out = {};
  for (const e of entries || []) {
    const tags = tagsOfName(e.dish);
    for (const m of MICROS) if (m.tag && tags.includes(m.tag)) (out[m.key] ||= []).push(e.dish);
  }
  return out;
}
