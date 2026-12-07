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

const KEYS = ["sugar", "saturatedFat", "omega3", "vitaminD", "epaDha"];
/** { sugar?, saturatedFat?, omega3? } per 100 g for a food slug: only the fields we have. */
export function extrasFor(slug) {
  const row = T[slug];
  if (!row) return {};
  return Object.fromEntries(KEYS.map((k, i) => [k, row[i] ?? null]).filter(([, v]) => v !== null));
}
/** How many foods have each field (for the docs and a test). */
export const coverage = () => Object.fromEntries(KEYS.map((k, i) => [k, Object.values(T).filter((r) => (r[i] ?? null) !== null).length]));
export const SLUGS = Object.keys(T);
