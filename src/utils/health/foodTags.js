// Qualitative food tags ("iron", "satFat"…) for the Indian foods in src/data/calorieFoods.js and for anything a person logs by name.
// They are a food-class judgement, NOT measured amounts: the app has no per-nutrient micro data yet (see docs/health-reports.md).
import { FOODS } from "../../data/calorieFoods.js";
import { tagsFromExtras } from "../nutrientExtras.js";

export const TAGS = {
  iron: "Iron-rich", vitC: "Vitamin C", fibre: "High fibre", lowGI: "Slow-release carbs", highGI: "Fast carbs",
  satFat: "Saturated fat", fried: "Fried", addedSugar: "Added sugar", purine: "High purine", omega3: "Omega-3",
  b12: "B12", vitD: "Vitamin D", calcium: "Calcium", folate: "Folate", dairy: "Dairy", protein: "Protein",
  potassium: "Potassium", magnesium: "Magnesium", zinc: "Zinc", ala: "Plant omega-3", fishOmega3: "Fish omega-3",
};

const eggs = ["boiled-egg", "fried-egg", "omelette", "egg-curry", "egg-bhurji"];
const paneer = ["paneer", "paneer-tikka", "palak-paneer", "paneer-butter-masala", "kadai-paneer", "matar-paneer", "shahi-paneer", "paneer-bhurji"];
const fish = ["salmon", "tuna-canned", "prawn-curry", "fish-curry", "fish-fry"];
const meat = ["chicken-breast", "chicken-curry", "chicken-tikka", "tandoori-chicken", "butter-chicken", "chicken-65", "mutton-curry", "chicken-biryani"];
const milk = ["milk", "toned-milk", "curd", "raita", "buttermilk", "lassi", "curd-rice"];
const nuts = ["almonds", "cashews", "peanuts", "walnuts", "peanut-butter"];

const BY_SLUG = {
  iron: ["rajma", "chole", "masoor-dal", "chana-dal", "palak-paneer", "soya-chunks", "tofu", "dates", "raisins", "jaggery", "mutton-curry", "poha", "dhokla"],
  vitC: ["orange", "guava", "kiwi", "strawberries", "pineapple", "papaya", "tomato", "mango", "lauki-sabzi"],
  b12: [...milk.filter((s) => s !== "curd-rice"), ...paneer, ...eggs, ...fish, ...meat],
  vitD: ["salmon", "tuna-canned", "boiled-egg", "fried-egg", "omelette", "egg-curry", "egg-bhurji", "fish-curry"],
  calcium: [...milk, ...paneer, "almonds", "tofu", "ragi"],
  folate: ["moong-dal", "masoor-dal", "chana-dal", "dal", "rajma", "chole", "palak-paneer", "sambar", "besan-chilla"],
  dairy: milk,
  protein: [...eggs, ...paneer, ...fish, ...meat, "soya-chunks", "tofu", "dal", "moong-dal", "masoor-dal", "chana-dal", "rajma", "chole", "besan-chilla"],
  omega3: ["salmon", "tuna-canned", "walnuts", "fish-curry", "flaxseed", "chia-seeds", "mustard-oil"],
  ala: ["walnuts", "flaxseed", "chia-seeds", "mustard-oil"],
  fishOmega3: ["salmon", "tuna-canned", "fish-curry", "fish-fry"],
  potassium: ["banana", "coconut-water", "sweet-potato", "potato-boiled", "tomato", "dal", "rajma", "chole", "milk", "toned-milk", "orange", "papaya", "dates"],
  magnesium: ["almonds", "cashews", "walnuts", "peanuts", "oats-cooked", "oats-dry", "rajma", "chole", "brown-rice", "soya-chunks", "tofu"],
  zinc: ["chole", "rajma", "cashews", "almonds", "peanuts", ...paneer, "mutton-curry", ...eggs, "oats-dry", "soya-chunks"],
  satFat: ["ghee", "butter", "roti-with-ghee", "paneer-butter-masala", "shahi-paneer", "butter-chicken", "dal-makhani", "mutton-curry", "ice-cream", "kheer", "aloo-paratha"],
  fried: ["puri", "samosa", "pakora", "medu-vada", "vada-pav", "chicken-65", "fish-fry", "jalebi", "gulab-jamun", "paratha"],
  addedSugar: ["sugar", "honey", "jaggery", "gulab-jamun", "rasgulla", "jalebi", "kheer", "ice-cream", "lassi", "chai"],
  highGI: ["rice", "jeera-rice", "lemon-rice", "naan", "bread-white", "potato-boiled", "watermelon", "jalebi", "puri", "vada-pav"],
  lowGI: ["dal", "moong-dal", "masoor-dal", "chana-dal", "rajma", "chole", "besan-chilla", "sambar", "oats-cooked", "apple", "orange", "guava", "papaya", "pomegranate", ...nuts, "tofu", "soya-chunks", ...eggs, ...paneer],
  purine: ["mutton-curry", "prawn-curry"],
};

// Words in a logged dish's name (the AI can name foods we do not have).
const BY_WORD = {
  iron: ["palak", "spinach", "methi", "bajra", "ragi", "liver", "beetroot", "sattu", "rajma", "chana"],
  vitC: ["amla", "lemon", "nimbu", "capsicum", "orange", "guava", "kiwi"],
  folate: ["palak", "spinach", "methi", "dal", "sprouts"],
  purine: ["liver", "kidney", "sardine", "anchov", "beer", "organ", "keema"],
  fried: ["fried", "fry", "pakora", "bhaji", "samosa", "puri", "kachori", "tikki", "fritter"],
  addedSugar: ["cake", "cola", "soda", "juice", "mithai", "halwa", "ladoo", "laddu", "barfi", "pastry", "chocolate", "cookie", "biscuit", "sweet"],
  satFat: ["ghee", "butter", "cream", "makhani", "malai"],
  omega3: ["salmon", "mackerel", "sardine", "flax", "chia"],
  fibre: ["oats", "sprouts", "salad", "millet", "bajra", "ragi", "jowar", "whole wheat", "brown"],
  lowGI: ["sprouts", "salad", "millet", "bajra", "ragi", "jowar"],
};

const tagsBySlug = new Map();
for (const [tag, slugs] of Object.entries(BY_SLUG)) for (const s of slugs) tagsBySlug.set(s, [...(tagsBySlug.get(s) || []), tag]);

/** Tags for a food from the app's own data: the list above, plus "fibre" when the app's own numbers say 3 g or more per 100 g. */
export function tagsOfFood(food) {
  const tags = new Set(tagsBySlug.get(food.slug) || []);
  if ((food.per100g?.fiber || 0) >= 3 && food.group !== "fat") tags.add("fibre");
  return [...tags];
}

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const NAMES = FOODS.flatMap((f) => [f.name, ...(f.aka || [])].map((n) => ({ n: norm(n.replace(/\(.*?\)/g, "")), food: f }))).filter((x) => x.n)
  .sort((a, b) => b.n.length - a.n.length); // longest first: "roti with ghee" before "roti"

/** The calorie-page food a logged dish name ("1 bowl of rajma curry") is, or null. */
export function matchFood(dish) {
  const d = ` ${norm(String(dish).replace(/^\d+(?:\.\d+)?\s+\S+\s+of\s+/i, ""))} `;
  const hit = NAMES.find((x) => d.includes(` ${x.n} `) || d.includes(` ${x.n}s `));
  return hit ? hit.food : null;
}

/** Tags for something a person logged or searched by name: the matching calorie-page food first, name words otherwise. */
export function tagsOfName(dish) {
  const food = matchFood(dish);
  if (food) return tagsOfFood(food);
  const d = norm(dish);
  const tags = [];
  for (const [tag, words] of Object.entries(BY_WORD)) if (words.some((w) => d.includes(w))) tags.push(tag);
  return tags;
}

/**
 * Tags for a logged entry: from its name as above, then corrected by the entry's own numbers when it has them (an entry with
 * saturated fat under 5 g is not "Saturated fat" whatever its name; one with 10 g or more of sugar is "Added sugar"; 0.5 g omega-3 counts).
 */
export function tagsOfEntry(entry) {
  const tags = new Set(tagsOfName(entry?.dish));
  const real = tagsFromExtras(entry);
  for (const [tag, has] of [["satFat", real.satFat], ["addedSugar", real.addedSugar], ["omega3", real.omega3]]) {
    if (has === true) tags.add(tag);
    else if (has === false) tags.delete(tag);
  }
  return [...tags];
}
