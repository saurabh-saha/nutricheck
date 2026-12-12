// Editing how much of a logged food was eaten: the amount changes, and the calories and nutrients follow.
// Pure (no storage), so the numbers can be tested without a screen.
import { gramsPerUnit, nutritionFor, cleanDishLabel, unitInfo, parseFoodQuery, inferUnit, cleanPortionData } from "./units.js";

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

/** Did the person type a different food in the name box (not just a different capitalisation)? */
export const isRenamed = (typed, parsed) => String(typed || "").trim().toLowerCase() !== String(parsed?.name || "").trim().toLowerCase();

/**
 * What to look up when a logged food is renamed: the food typed ("1 bowl dal" -> dal, 1 bowl), and the amount to price it at.
 * A typed amount wins; otherwise the entry's own; an entry with no unit ("poha") gets the food's usual one.
 */
export function renameQuery(typed, parsed, quantity, unit) {
  const p = parseFoodQuery(typed);
  const food = p.food.trim();
  const q = p.quantity ?? quantity;
  const u = p.unit || (parsed.ok && unit !== "serving" ? unit : inferUnit(food) || "bowl");
  return { food, quantity: q, unit: u };
}

/**
 * The changes to save for a renamed food, from the AI's answer for it: the new name and amount, the new food's
 * own nutrition, and its per-100 g data (the old food's is cleared so a later edit can't rescale with it).
 * Null when the answer has no usable calories (a failed lookup must not half-save a rename).
 */
export function renamedEntry({ food, quantity, unit }, suggestions) {
  const hit = (Array.isArray(suggestions) ? suggestions : []).find((s) => s && s.nutrition && Number.isFinite(Number(s.nutrition.calories)));
  if (!hit) return null;
  const item = { ...hit, baseQuantity: quantity, baseUnit: unit };
  const nutrition = nutritionFor(item, quantity, unit) || hit.nutrition;
  const portion = cleanPortionData(hit);
  return {
    dish: buildLabel(food, quantity, unit, true),
    nutrition,
    extras: { per100g: portion.per100g ?? null, unitGrams: portion.unitGrams ?? null, defaultUnit: portion.defaultUnit ?? null },
  };
}

/** A logged entry with the sheet's changes applied (a renamed food's per-100 g data goes on the entry itself). */
export const applyEdit = (entry, { extras, ...changes }) => ({ ...entry, ...(extras || {}), ...changes });

const dayLabelOf = (date) => {
  if (!date) return "No date";
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

/** The question asked before a food is deleted (History's bin and the edit sheet's Delete use the same words). */
export const deleteQuestion = (entry) => `Delete "${entry.dish}" from ${dayLabelOf(entry.date)}? This can't be undone.`;
