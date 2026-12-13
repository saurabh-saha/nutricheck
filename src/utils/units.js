// Serving units shown to users and sent to the AI, so both mean the same thing.
// Pure module (no browser APIs): also imported by the Netlify function.
import { scaleValue } from "./nutrientExtras.js";
export const UNITS = [
  { key: "bowl",  label: "Bowl",  emoji: "🥣", short: "~250 ml", help: "A medium katori/bowl, about 250 ml. Dal, curry, rice, poha, cereal." },
  { key: "piece", label: "Piece", emoji: "🫓", short: "1 item",  help: "One whole item: a roti, egg, idli, dosa, banana, biscuit." },
  { key: "plate", label: "Plate", emoji: "🍛", short: "1 meal",  help: "A full plate or thali, as served. Biryani, pasta, a meal." },
  { key: "cup",   label: "Cup",   emoji: "☕", short: "~240 ml", help: "A standard cup or glass, about 240 ml. Tea, coffee, milk, juice." },
  { key: "g",     label: "Grams", emoji: "⚖️", short: "g",       help: "Weight in grams, if you weighed it. Most accurate." },
  { key: "ml",    label: "ml",    emoji: "🧃", short: "ml",      help: "Volume in millilitres, for drinks and liquids." },
];

export const unitInfo = (key) => UNITS.find((u) => u.key === key);

// How the AI should read "2 bowl of dal".
export const describeServing = (quantity, unit, dish) => {
  const u = unitInfo(unit);
  const amount = `${quantity} ${unit}`;
  return u ? `${amount} of ${dish} (${unit} = ${u.help.split(".")[0].toLowerCase()})` : `${amount} of ${dish}`;
};

// Fix labels saved by an older bug: "4 piece of 4 piece of idli" -> "4 piece of idli".
export const cleanDishLabel = (label) => {
  let s = String(label || "").trim();
  const re = /^(\d+(?:\.\d+)?\s+\S+\s+of\s+)(\d+(?:\.\d+)?\s+\S+\s+of\s+)/i;
  while (re.test(s)) s = s.replace(re, "$1");
  return s;
};

/**
 * The label as people read it: "2 piece of roti" -> "2 pieces of roti". Display only: the stored label keeps the singular unit
 * (parseServing and older entries rely on that). g and ml, and an amount of exactly 1, are left as they are.
 */
export const displayLabel = (label) => {
  const s = cleanDishLabel(label);
  return s.replace(/^(\d+(?:\.\d+)?)\s+(piece|bowl|plate|cup)\s+of\s+/i, (m, q, unit) => (Number(q) === 1 ? m : m.replace(new RegExp(`\\s${unit}\\s`, "i"), (u) => `${u.slice(0, -1)}s `)));
};

export const isMeasure = (unit) => unit === "g" || unit === "ml";

// ---- Understanding what people type -------------------------------------

const UNIT_WORDS = {
  bowl: ["bowl", "bowls", "katori", "katoris"],
  piece: ["piece", "pieces", "pc", "pcs", "nos", "no", "slice", "slices"],
  plate: ["plate", "plates", "thali", "thalis"],
  cup: ["cup", "cups", "glass", "glasses", "mug", "mugs"],
  g: ["g", "gm", "gms", "gram", "grams", "gr"],
  ml: ["ml", "mls", "millilitre", "millilitres", "milliliter", "milliliters"],
};
const WORD_TO_UNIT = Object.fromEntries(Object.entries(UNIT_WORDS).flatMap(([u, ws]) => ws.map((w) => [w, u])));
const NUMBER_WORDS = { half: 0.5, "½": 0.5, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

// Units that are converted to g or ml: word -> [unit, how many of it in one].
const CONVERT = { l: ["ml", 1000], lt: ["ml", 1000], litre: ["ml", 1000], litres: ["ml", 1000], liter: ["ml", 1000], liters: ["ml", 1000], floz: ["ml", 29.57], oz: ["g", 28.35], kg: ["g", 1000] };
// A count word after the food ("2 dhokla pieces", "3 roti pcs") is the unit, not part of the name.
const TRAILING_COUNT = /^(.+?)\s+(?:pieces?|pcs?|nos|slices?)$/i;
const NUM = String.raw`\d+\/\d+|\d+(?:[.,]\d+)?|½|half|one|two|three|four|five|six|seven|eight|nine|ten|an?`;

/** How much of one food a single entry may hold (after converting to g / ml). Anything outside is a typo, not a meal. */
export const QUANTITY_LIMITS = { measure: [1, 5000], count: [0.1, 100], portion: [0.1, 50] };
const limitsFor = (unit) => (unit === "g" || unit === "ml" ? QUANTITY_LIMITS.measure : unit === "bowl" || unit === "plate" || unit === "cup" ? QUANTITY_LIMITS.portion : QUANTITY_LIMITS.count);
const toQuantity = (numStr) => {
  const t = numStr.toLowerCase();
  if (t in NUMBER_WORDS) return NUMBER_WORDS[t];
  const f = t.match(/^(\d+)\/(\d+)$/);
  if (f) return Number(f[2]) ? Number(f[1]) / Number(f[2]) : NaN;
  return Number(/^\d+,\d{1,2}$/.test(t) ? t.replace(",", ".") : t.replace(/,/g, ""));
};

/**
 * "2 eggs" -> { quantity: 2, unit: null, food: "eggs" }
 * "200g paneer" / "200 gm paneer" -> { quantity: 200, unit: "g", food: "paneer" }
 * "1 bowl of dal" -> { quantity: 1, unit: "bowl", food: "dal" }
 * "2x roti", "1/2 bowl dal", "1,5 bowl dal", "1.5L milk" (-> 1500 ml), "4 oz paneer" (-> 113.4 g), "2 dhokla pieces" (-> 2 piece)
 * "dal" -> { quantity: null, unit: null, food: "dal" }
 * An amount that is zero, negative or absurd comes back as { quantity: null, unit: null, food: raw, error: "short message" }.
 */
export function parseFoodQuery(text) {
  const raw = String(text || "").trim();
  const bad = (error) => ({ quantity: null, unit: null, food: raw, error });
  if (/^[-−–]\s*\d/.test(raw)) return bad("The amount must be more than zero.");
  const norm = raw.replace(/\bfl\.?\s*oz\b/gi, "floz");
  const m = norm.match(new RegExp(`^(${NUM})\\s*(?:x(?=\\s))?\\s*([a-z]+)?\\s+(?:of\\s+)?(.+)$`, "i"))
    || norm.match(/^(\d+(?:[.,]\d+)?)([a-z]+)\s+(?:of\s+)?(.+)$/i); // "200g paneer"
  if (!m) return { quantity: null, unit: null, food: raw };
  const [, numStr, maybeUnit, rest] = m;
  let quantity = toQuantity(numStr);
  const word = maybeUnit?.toLowerCase();
  let unit = word ? WORD_TO_UNIT[word] ?? null : null;
  if (!unit && word && CONVERT[word]) { unit = CONVERT[word][0]; quantity = Math.round(quantity * CONVERT[word][1] * 100) / 100; }
  // If the word after the number wasn't a unit, it's part of the food ("2 eggs"); a lone "x" is just "2x".
  let food = unit || word === "x" ? rest.trim() : `${maybeUnit ? `${maybeUnit} ` : ""}${rest}`.trim();
  if (!unit) { const t = food.match(TRAILING_COUNT); if (t) { unit = "piece"; food = t[1].trim(); } }
  if (!food) return { quantity: null, unit: null, food: raw };
  if (!Number.isFinite(quantity) || quantity <= 0) return bad("The amount must be more than zero.");
  const [lo, hi] = limitsFor(unit);
  if (quantity < lo || quantity > hi) return bad(`That amount looks wrong. Use ${lo} to ${hi}${isMeasure(unit) ? ` ${unit}` : ""}.`);
  return { quantity, unit, food };
}

// Typical unit for a food, so "eggs" starts on Piece and "tea" on Cup.
const FOOD_UNITS = [
  ["piece", /\b(eggs?|roti|rotis|chapati|chapatis|phulka|paratha|parathas|naan|idli|idlis|dosa|dosas|uttapam|vada|vadas|samosa|samosas|banana|bananas|apple|apples|orange|oranges|mango|biscuits?|cookies?|bread|toast|slices?|sandwich|burger|pizza slice|momos?|ladoo|laddu|gulab jamun|puri|puris|kachori|pakora|cutlet|kebab|tikki|chicken leg|drumstick)\b/i],
  ["cup", /\b(tea|chai|coffee|milk|juice|lassi|buttermilk|chaas|smoothie|shake|milkshake|coke|soda|water|kombucha|latte|cappuccino|espresso)\b/i],
  ["plate", /\b(biryani|biriyani|briyani|biriani|beryani|pulao|thali|pasta|noodles|fried rice|chole bhature|pav bhaji|meal|salad bowl|maggi)\b/i],
  ["bowl", /\b(dal|daal|rice|curry|sabzi|sabji|poha|upma|oats|porridge|khichdi|soup|rajma|chole|chana|sambar|rasam|kadhi|raita|curd|dahi|yogurt|cereal|muesli|salad|paneer butter masala)\b/i],
];
export function inferUnit(food) {
  for (const [unit, re] of FOOD_UNITS) if (re.test(food || "")) return unit;
  return null;
}

// ---- Rescaling without a new search -------------------------------------

const UNIT_KEYS = ["bowl", "piece", "plate", "cup"];

// Grams in one unit of this item, if known (ml counted ~1 g).
export function gramsPerUnit(item, unit) {
  if (unit === "g" || unit === "ml") return 1;
  const g = Number(item?.unitGrams?.[unit]);
  return g > 0 ? g : null;
}

/**
 * Nutrition for `quantity` x `unit` of an item.
 * - With per-100 g data: any unit we know the grams for.
 * - Otherwise: only the unit it was searched/logged in, scaled by quantity.
 * Returns null when it can't be worked out without a new search.
 */
export function nutritionFor(item, quantity, unit) {
  if (!item) return null;
  // Sugar, saturated fat and omega-3 keep one decimal (a pinch of omega-3 must not round to 0); unknown stays unknown.
  const scale = (base, ratio) => Object.fromEntries(Object.entries(base).map(([k, v]) => [k, scaleValue(k, v, ratio)]));
  const grams = gramsPerUnit(item, unit);
  if (item.per100g && grams) return scale(item.per100g, (quantity * grams) / 100);
  if (item.nutrition && item.baseUnit === unit && item.baseQuantity > 0) {
    return scale(item.nutrition, quantity / item.baseQuantity);
  }
  return null;
}

// Keep only well-formed per-100 g / grams-per-unit data from the AI.
export function cleanPortionData(item) {
  const per100g = item?.per100g && typeof item.per100g === "object"
    && Number(item.per100g.calories) >= 0 ? item.per100g : null;
  const unitGrams = {};
  for (const k of UNIT_KEYS) {
    const g = Number(item?.unitGrams?.[k]);
    if (g > 0 && g < 5000) unitGrams[k] = Math.round(g);
  }
  const defaultUnit = UNIT_KEYS.includes(item?.defaultUnit) ? item.defaultUnit : undefined;
  return per100g ? { per100g, unitGrams, ...(defaultUnit ? { defaultUnit } : {}) } : {};
}

// ---- Weight in grams ------------------------------------------------------

export const MAX_GRAMS = 5000;

// A single entry above this many kcal is a typing slip (250 bowls), not a meal.
export const MAX_ENTRY_KCAL = 10000;
export const AMOUNT_LOOKS_WRONG = "That amount looks wrong. Check the number and the unit.";

// True when an amount weighs more than the bound or its calories are absurd. `nutrition` is what nutritionFor gave for it.
export function amountLooksWrong(item, quantity, unit, nutrition) {
  const grams = weightGrams(item, quantity, unit);
  if (grams != null && grams > MAX_GRAMS) return true;
  if (unit === "ml" && Number(quantity) > MAX_GRAMS) return true;
  return Number(nutrition?.calories) > MAX_ENTRY_KCAL;
}

// What this amount weighs in grams, or null when we can't tell (no grams for
// the unit, or a volume in ml). Exact for "g", an estimate for bowl/piece/etc.
export function weightGrams(item, quantity, unit) {
  if (unit === "ml") return null;
  const per = gramsPerUnit(item, unit);
  const q = Number(quantity);
  return per && q > 0 ? Math.round(q * per) : null;
}

// The same weight expressed in another unit (quarter steps for bowl/piece/...),
// so switching unit never changes how much you're eating. null if unknown.
export function convertAmount(item, quantity, fromUnit, toUnit) {
  if (fromUnit === toUnit) return { quantity, unit: toUnit };
  const grams = weightGrams(item, quantity, fromUnit);
  if (grams == null) return null;
  if (toUnit === "g") return { quantity: grams, unit: "g" };
  const per = gramsPerUnit(item, toUnit);
  if (!per || toUnit === "ml") return null;
  return { quantity: Math.max(0.25, Math.round((grams / per) * 4) / 4), unit: toUnit };
}

// A typed weight as an amount in grams (whole grams, 1 to MAX_GRAMS), or null.
export function amountFromGrams(text) {
  const g = Math.round(Number(String(text).replace(/[^\d.]/g, "")));
  return g >= 1 ? { quantity: Math.min(g, MAX_GRAMS), unit: "g" } : null;
}

// The count unit ("bowl", "piece"...) an item can go back to from grams.
export function countUnitFor(item, preferred) {
  const ok = (u) => u && u !== "g" && u !== "ml" && gramsPerUnit(item, u);
  return [preferred, item?.baseUnit, item?.defaultUnit, ...UNIT_KEYS].find(ok) || null;
}
