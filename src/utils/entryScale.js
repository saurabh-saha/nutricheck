// Editing how much of a logged food was eaten: the amount changes, and the calories and nutrients follow.
// Pure (no storage), so the numbers can be tested without a screen.
import { gramsPerUnit, nutritionFor, cleanDishLabel, unitInfo } from "./units.js";

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const tidy = (n) => (Math.round(n * 100) / 100).toString(); // 1.5, 2, 0.25 (no trailing zeros)

/** "1 piece of Masala omelette" -> { quantity: 1, unit: "piece", name: "Masala omelette", ok: true }. Anything else is one serving of itself. */
export function parseServing(dish) {
  const label = cleanDishLabel(dish || "");
  const m = label.match(/^(\d+(?:\.\d+)?)\s+([A-Za-z]+)\s+of\s+(.+)$/);
  if (!m) return { quantity: 1, unit: "serving", name: label, ok: false };
  const unit = m[2].toLowerCase();
  return { quantity: Number(m[1]), unit, name: m[3].trim(), ok: true };
}

/** The label to store for an amount: "2 piece of Masala omelette" (the same shape the app writes when you log). */
export const buildLabel = (name, quantity, unit, ok = true) => (ok ? `${tidy(quantity)} ${unit} of ${name}` : num(quantity) === 1 ? name : `${tidy(quantity)} × ${name}`);

/** Units the amount can be switched to: those we know the weight of (when the entry has per-100 g data), else just its own. */
export function unitsFor(entry, parsed) {
  const own = parsed.unit;
  if (!(entry?.per100g && parsed.ok)) return [own];
  const known = Object.keys(entry.unitGrams || {}).filter((k) => unitInfo(k) && num(entry.unitGrams[k]) > 0);
  return [...new Set([own, ...known, "g"])];
}

/**
 * Step for the +/- buttons (dir 1 = More, -1 = Less): tens for grams and ml; for counts (piece, bowl, plate, cup) one at a time,
 * with halves only below 1 or when the amount is already fractional (so 0.5 -> 1 and 2.5 -> 3, but 2 -> 3).
 */
export const stepFor = (unit, quantity = 1, dir = 1) => {
  if (unit === "g" || unit === "ml") return 10;
  const q = Number(quantity);
  const fractional = !Number.isInteger(q);
  if (dir < 0) return q <= 1 || fractional ? 0.5 : 1;
  return q < 1 || fractional ? 0.5 : 1;
};

/**
 * The nutrition for a new amount, or null when it can't be worked out.
 * With per-100 g data: any unit with a known weight. Without: the same unit, scaled by the ratio to the amount it was logged with.
 */
export function rescale(entry, parsed, quantity, unit) {
  const q = num(quantity);
  if (!(q > 0)) return null;
  const base = entry?.nutrition || {};
  if (entry?.per100g && gramsPerUnit(entry, unit)) {
    const scaled = nutritionFor(entry, q, unit);
    return scaled ? { ...base, ...scaled } : null;
  }
  if (unit === parsed.unit && parsed.quantity > 0) {
    const ratio = q / parsed.quantity;
    return Object.fromEntries(Object.entries(base).map(([k, v]) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return [k, v];
      return [k, k === "calories" ? Math.round(n * ratio) : Math.round(n * ratio * 10) / 10];
    }));
  }
  return null;
}

/** A logged entry with the sheet's changes applied (extras, if any, go on the entry itself). */
export const applyEdit = (entry, { extras, ...changes }) => ({ ...entry, ...(extras || {}), ...changes });

const dayLabelOf = (date) => {
  if (!date) return "No date";
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

/** The question asked before a food is deleted (History's bin and the edit sheet's Delete use the same words). */
export const deleteQuestion = (entry) => `Delete "${entry.dish}" from ${dayLabelOf(entry.date)}? This can't be undone.`;
