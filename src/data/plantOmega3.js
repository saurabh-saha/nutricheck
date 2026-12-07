// A few plant foods rich in ALA (the omega-3 in plants) that are not in calorieFoods.js (which feeds the public calorie pages and has its own
// checks), so they are kept here, in the same shape, for the omega-3 suggestions only. Typical USDA FoodData Central values per 100 g; check
// before relying on them. Only foods with well-established figures are listed.
const s = (label, grams, kind = "piece", counts = [1], plural) => ({ label, grams, kind, counts, plural: plural || `${label}s` });
export const PLANT_OMEGA3_FOODS = [
  { slug: "flaxseed", name: "Flaxseed (alsi)", group: "nuts", per100g: { calories: 534, protein: 18.3, carbs: 28.9, fat: 42.2, fiber: 27.3 }, servings: [s("tablespoon of ground flaxseed", 10, "other", [1, 2], "tablespoons of ground flaxseed")], about: "Ground flaxseed." },
  { slug: "chia-seeds", name: "Chia seeds", group: "nuts", per100g: { calories: 486, protein: 16.5, carbs: 42.1, fat: 30.7, fiber: 34.4 }, servings: [s("tablespoon of chia seeds", 12, "other", [1, 2], "tablespoons of chia seeds")], about: "Chia seeds." },
  { slug: "mustard-oil", name: "Mustard oil", group: "fat", per100g: { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 }, servings: [s("teaspoon of mustard oil", 5, "other", [1, 2], "teaspoons of mustard oil")], about: "Mustard oil." },
];
