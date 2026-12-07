// Sugar, saturated fat and omega-3 per 100 g for a few of the foods in calorieFoods.js: typical values from USDA FoodData Central
// (total sugars; saturated fat; ALA or EPA+DHA+ALA for omega-3). Only foods whose figure is well established are here; every other food
// is UNKNOWN for these fields, not zero. They are typical values, not lab values: check against the label or a reference before relying
// on them, and extend this list only with sourced numbers.
// slug: [sugar g, saturatedFat g, omega3 (plant, ALA) g, vitaminD µg, epaDha mg]  (null or missing = not filled in)
const T = {
  sugar: [100, null, null], honey: [82, null, null], "ice-cream": [21, null, null], "bread-white": [5, null, null],
  banana: [12, null, null], apple: [10, null, null], mango: [14, null, null], grapes: [16, null, null], orange: [9, null, null],
  watermelon: [6, null, null], pineapple: [10, null, null], papaya: [8, null, null], guava: [9, null, null], pomegranate: [14, null, null],
  kiwi: [9, null, null], strawberries: [5, null, null], dates: [66, null, null], raisins: [59, null, null], "coconut-water": [2.6, null, null],
  tomato: [2.6, null, null], carrot: [4.7, null, null], "sweet-potato": [6.5, null, null],
  milk: [5, 1.9, null], curd: [4.7, 2.1, null],
  ghee: [null, 62, null], butter: [0.1, 51, null],
  almonds: [4, 3.8, null], cashews: [6, 7.8, null], peanuts: [4, 6.3, null], "peanut-butter": [9, 10, null],
  walnuts: [2.6, 6.1, 9.1], salmon: [null, null, null, 11, 2100], "boiled-egg": [1.1, 3.3, null, 1.1], "tuna-canned": [null, null, null, 1.7, 240],
  flaxseed: [1.6, 3.7, 22.8], "chia-seeds": [0, 3.3, 17.8], "mustard-oil": [0, 11.6, 5.9],
};

// Vitamins and minerals per 100 g (iron, calcium, potassium, sodium, magnesium, zinc, vitamin C in mg; vitamin B12 in µg), typical USDA values for
// the foods listed. Everything else is unknown, not zero. Check against a reference before relying on them.
const M = {
  milk: { calcium: 113, potassium: 132, vitaminB12: 0.5, sodium: 43, magnesium: 10, zinc: 0.4 },
  curd: { calcium: 121, potassium: 155, vitaminB12: 0.4, sodium: 46, magnesium: 12, zinc: 0.6 },
  "boiled-egg": { iron: 1.2, calcium: 50, vitaminB12: 1.1, potassium: 126, sodium: 124, magnesium: 10, zinc: 1.1 },
  almonds: { iron: 3.7, calcium: 269, potassium: 733, magnesium: 270, zinc: 3.1, sodium: 1 },
  cashews: { iron: 6.7, calcium: 37, potassium: 660, magnesium: 292, zinc: 5.8, sodium: 12 },
  walnuts: { iron: 2.9, calcium: 98, potassium: 441, magnesium: 158, zinc: 3.1, sodium: 2 },
  peanuts: { iron: 4.6, calcium: 92, potassium: 705, magnesium: 168, zinc: 3.3, sodium: 18 },
  orange: { vitaminC: 53, calcium: 40, potassium: 181, magnesium: 10 },
  guava: { vitaminC: 228, potassium: 417, magnesium: 22, calcium: 18, iron: 0.3, zinc: 0.2 },
  kiwi: { vitaminC: 93, potassium: 312, magnesium: 17, calcium: 34 },
  strawberries: { vitaminC: 59, potassium: 153, calcium: 16, magnesium: 13 },
  papaya: { vitaminC: 61, potassium: 182, calcium: 20, magnesium: 21 },
  pineapple: { vitaminC: 48, potassium: 109 },
  mango: { vitaminC: 36, potassium: 168 },
  banana: { potassium: 358, magnesium: 27, vitaminC: 8.7 },
  tomato: { vitaminC: 14, potassium: 237 },
  dates: { potassium: 696, magnesium: 54, iron: 0.9, calcium: 64 },
  raisins: { potassium: 749, iron: 1.9, calcium: 50, magnesium: 32 },
  "coconut-water": { potassium: 250, sodium: 105, magnesium: 25, calcium: 24 },
  salmon: { vitaminB12: 3.2, potassium: 384, sodium: 59 },
};

const KEYS = ["sugar", "saturatedFat", "omega3", "vitaminD", "epaDha"];
/** { sugar?, saturatedFat?, omega3? } per 100 g for a food slug: only the fields we have. */
export function extrasFor(slug) {
  const row = T[slug];
  if (!row) return M[slug] ? { ...M[slug] } : {};
  return { ...Object.fromEntries(KEYS.map((k, i) => [k, row[i] ?? null]).filter(([, v]) => v !== null)), ...(M[slug] || {}) };
}
/** How many foods have each field (for the docs and a test). */
export const coverage = () => Object.fromEntries(KEYS.map((k, i) => [k, Object.values(T).filter((r) => (r[i] ?? null) !== null).length]));
export const SLUGS = Object.keys(T);

/** How many foods have any vitamin or mineral figure, and how many have each. */
export function microCoverage() {
  const per = {};
  for (const m of Object.values(M)) for (const k of Object.keys(m)) per[k] = (per[k] || 0) + 1;
  return { foods: Object.keys(M).length, per };
}
