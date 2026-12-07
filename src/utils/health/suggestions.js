// Concrete foods for a food focus, from our own data: the Indian foods in calorieFoods.js and the tag table (foodTags.js).
// Ranked for the focus; no AI, no new numbers. The result has the shape the Nutrition page's "suggested fix" flow already takes.
import { FOODS } from "../../data/calorieFoods.js";
import { standardServing } from "../caloriePages.js";
import { tagsOfFood, TAGS } from "./foodTags.js";
import { extrasFor } from "../../data/extraNutrients.js";
import { MICRO_KEYS, EXTRA_INFO } from "../nutrientExtras.js";

export const PER_FOCUS = 5;

// For a tag, which nutrient shows on the row and adds a little to the ranking (per serving, from the app's own food data).
const NUTRIENT = { fibre: ["fiber", "fibre"], protein: ["protein", "protein"], lowGI: ["fiber", "fibre"], satFat: ["fat", "fat"], fried: ["fat", "fat"], highGI: ["carbs", "carbs"], addedSugar: ["carbs", "carbs"] };
const round = (n) => Math.round(n * 10) / 10;

// The unit the add-food sheet understands for a serving, like the calorie pages' "open in the app" link.
function appUnit(food) {
  const s = food.servings[0];
  return ["piece", "bowl", "plate", "cup"].includes(s.kind) ? { quantity: 1, unit: s.kind } : { quantity: round(s.grams), unit: "g" };
}

function describe(food, card) {
  const std = standardServing(food);
  const tags = tagsOfFood(food);
  const matched = card.focus.filter((t) => tags.includes(t));
  const slowed = card.easeOff.filter((t) => tags.includes(t));
  const shown = [];
  for (const t of [...matched, ...slowed]) { const n = NUTRIENT[t]; if (n && !shown.some((x) => x.key === n[0])) shown.push({ key: n[0], label: n[1], grams: std[n[0]] }); }
  if (!shown.length) shown.push({ key: "protein", label: "protein", grams: std.protein });
  const { quantity, unit } = appUnit(food);
  // Sugar, saturated fat and omega-3 for the serving, only where our table has them (unknown otherwise).
  const per100 = extrasFor(food.slug);
  const extras = Object.fromEntries(Object.entries(per100).map(([k, v]) => [k, round((v * std.grams) / 100)]));
  return {
    extras,
    slug: food.slug, name: food.name.replace(/\s*\(.*\)\s*$/, ""), portion: std.label, grams: std.grams, calories: std.calories,
    nutrients: [
      ...(MICRO_KEYS.includes(card.by) && extras[card.by] !== undefined ? [`${extras[card.by]} ${EXTRA_INFO[card.by].unit} ${EXTRA_INFO[card.by].label.toLowerCase()}`] : []),
      ...((matched.includes("omega3") || matched.includes("ala")) && extras.omega3 !== undefined ? [`${extras.omega3} g omega-3`] : []),
      ...(matched.includes("vitD") && extras.vitaminD !== undefined ? [`${extras.vitaminD} µg vitamin D`] : []),
      ...(matched.includes("fishOmega3") && extras.epaDha !== undefined ? [`${extras.epaDha} mg EPA+DHA`] : []),
      ...shown.map((n) => `${round(n.grams)} g ${n.label}`),
    ].slice(0, 2),
    tags, matched, slowed,
    why: matched.length ? `${matched.map((t) => TAGS[t]).join(" · ")}` : `${slowed.map((t) => TAGS[t]).join(" · ")}`,
    // What the Nutrition page's addFix() takes: name, quantity, unit, meal, nutrition (for that serving).
    fix: { name: food.name.replace(/\s*\(.*\)\s*$/, ""), quantity, unit, nutrition: { calories: std.calories, protein: std.protein, carbs: std.carbs, fat: std.fat, fiber: std.fiber, vitamins: 0, minerals: 0, ...extras } },
  };
}

/** Foods that fit a card's focus, best first: more of its "more" tags, a little for fibre or protein content, none that carry a "go easy" tag. */
// (the card may carry `by`: a nutrient to sort and show, such as "iron")
export function suggestFor(card, { limit = PER_FOCUS, foods = card.foods || FOODS, by = card.by || "fit" } = {}) {
  const scored = [];
  for (const food of foods) {
    const tags = tagsOfFood(food);
    // The first tag of a focus is its main one (iron before vitamin C): it counts for more.
    const hit = card.focus.reduce((n, t, i) => n + (tags.includes(t) ? card.focus.length - i : 0), 0);
    if (!hit || card.easeOff.some((t) => tags.includes(t))) continue;
    const std = standardServing(food);
    // What the serving really gives counts most for fibre and protein, so a food with the tag but a pinch of it does not lead.
    const score = hit * 1.5 + (card.focus.includes("fibre") ? Math.min(5, std.fiber / 1.5) : 0) + (card.focus.includes("protein") ? Math.min(5, std.protein / 5) : 0);
    // A little for protein (so a real dish beats a spoonful), and less for sugary, fried or fatty foods the focus did not ask for.
    const treat = ["addedSugar", "fried", "satFat"].filter((t) => tags.includes(t) && !card.focus.includes(t)).length;
    scored.push({ food, score: score + Math.min(2, std.protein / 5) - treat * 2.5, calories: std.calories });
  }
  scored.sort((a, b) => b.score - a.score || a.calories - b.calories);
  const all = scored.map((s) => describe(s.food, card));
  return sortSuggestions(all, by).slice(0, limit);
}

const SORTS = { epaDha: { key: "epaDha", asc: false }, satFat: { key: "saturatedFat", asc: true }, sugar: { key: "sugar", asc: true }, omega3: { key: "omega3", asc: false }, vitaminD: { key: "vitaminD", asc: false } };
const MICRO_SORTS = Object.fromEntries(MICRO_KEYS.map((k) => [k, { key: k, asc: k === "sodium" }]));
export function sortSuggestions(list, by = "fit") {
  const s = SORTS[by] || MICRO_SORTS[by];
  if (!s) return list;
  const known = list.filter((x) => x.extras[s.key] !== undefined).sort((a, b) => (s.asc ? a.extras[s.key] - b.extras[s.key] : b.extras[s.key] - a.extras[s.key]));
  return [...known, ...list.filter((x) => x.extras[s.key] === undefined)];
}

/** Foods to go easy on for a card: the ones carrying its "go easy" tags, the most so first. */
export function goEasyFor(card, { limit = PER_FOCUS, foods = FOODS } = {}) {
  if (!card.easeOff.length) return [];
  const scored = [];
  for (const food of foods) {
    const hit = card.easeOff.filter((t) => tagsOfFood(food).includes(t)).length;
    if (hit) scored.push({ food, hit, calories: standardServing(food).calories });
  }
  scored.sort((a, b) => b.hit - a.hit || b.calories - a.calories);
  return scored.slice(0, limit).map((s) => describe(s.food, card));
}

/** A few suggestions across all cards for the Nutrition page's existing suggestions area: the best of each focus, no food twice. */
export function topAcross(cards, { limit = 3 } = {}) {
  const out = [], seen = new Set();
  for (let rank = 0; out.length < limit && rank < PER_FOCUS; rank++) {
    for (const c of cards) {
      const pick = suggestFor(c, { limit: rank + 1 })[rank];
      if (pick && !seen.has(pick.slug)) { seen.add(pick.slug); out.push({ ...pick, focus: c.title }); if (out.length >= limit) break; }
    }
  }
  return out;
}
