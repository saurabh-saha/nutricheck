// Checks the AI's nutrition numbers before people rely on them. Pure (no browser or Netlify APIs), so the
// Netlify functions and the tests share it.
//
//   Layer 1, ruleCheck: is it possible? Calories match the macros, nothing over 100 g per 100 g, sane portion
//     weights. Small slips are repaired; impossible numbers fail.
//   Layer 2, referenceCheck: does it match measured data? The dish's base food (catla) is looked up in
//     src/data/referenceFoods.json, and the cooking method (shallow fry) widens it into a band: water lost in
//     cooking concentrates the food, oil adds fat. Inside the band is "verified"; outside is pulled to its edge.
//   Judge: dishes with no reference row (curries, mixed dishes) get a second AI's opinion of a typical range.
//
// A checked dish carries `check: { status, source, base, method, notes, was, at, v }`.
//   status: verified | corrected (matched the reference) | checked (the judge agreed) | flagged (rough estimate)
import REFERENCE from "../data/referenceFoods.json" with { type: "json" };

export const CHECK_VERSION = 1;
export const METHODS = ["raw", "boiled", "steamed", "grilled", "roasted", "shallow_fry", "deep_fry", "curry"];
export const TRUSTED = ["verified", "corrected", "checked"];
const UNIT_KEYS = ["bowl", "piece", "plate", "cup"];
const MACROS = ["protein", "fat", "carbs"];

// Fat (g per 100 g of the dish) that cooking oil can add, least to most.
const OIL = { raw: [0, 0], boiled: [0, 1], steamed: [0, 1], grilled: [0, 4], roasted: [0, 5], shallow_fry: [2, 10], deep_fry: [5, 18], curry: [1, 8] };
// How cooking changes the base food per 100 g: water lost concentrates it, gravy dilutes it.
const YIELD = {
  animal: { raw: [1, 1], curry: [0.5, 1.15], cooked: [1, 1.45] },
  veg: { raw: [1, 1], curry: [0.6, 1.2], cooked: [0.9, 1.4] },
  staple: { cooked: [0.8, 1.25] }, // rice, dal ... the reference is already cooked
  other: { cooked: [0.9, 1.1] }, // dairy, fruit, nuts, fats: eaten as they are
};
// Grams in one unit; outside these the AI's guess is dropped.
const UNIT_RANGE = { piece: [3, 400], bowl: [100, 400], plate: [150, 800], cup: [150, 350] };
const FRY_WORDS = /\b(fry|fried|fries|pakora|pakoda|bhaji|bhajji|vada|samosa|kachori|puri|poori|chips|tempura|cutlet)\b/i;
const ALCOHOL = /\b(beer|wine|whisky|whiskey|rum|vodka|gin|brandy|cocktail|liquor|toddy|feni)\b/i;

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const r1 = (n) => Math.round(n * 10) / 10;
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
export const atwater = (p) => 4 * num(p.protein) + 4 * num(p.carbs) + 9 * num(p.fat);
export const normName = (s) => String(s || "").toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();

// Nutrition for the serving the item was searched in, from its per-100 g values (null if its grams are unknown).
function servingFrom(item) {
  const unit = item.baseUnit;
  const grams = unit === "g" || unit === "ml" ? 1 : num(item.unitGrams?.[unit]);
  if (!item.per100g || !grams || !(num(item.baseQuantity) > 0)) return null;
  const ratio = (num(item.baseQuantity) * grams) / 100;
  return Object.fromEntries(Object.entries(item.per100g).map(([k, v]) => [k, Number.isFinite(Number(v)) ? Math.round(Number(v) * ratio) : v]));
}

/** The base food, cooking method and "mostly one food" flag the AI gives for a dish, kept only when well formed. */
export function cleanFoodFacts(item) {
  const base = typeof item?.base === "string" ? normName(item.base).slice(0, 40) : "";
  const method = METHODS.includes(item?.method) ? item.method : undefined;
  return { ...(base ? { base } : {}), ...(method ? { method } : {}), ...(typeof item?.single === "boolean" ? { single: item.single } : {}) };
}

/**
 * Layer 1. Returns { item (with small slips repaired), problems: [plain sentences], failed }.
 * failed: numbers no real food can have, so the dish shouldn't be shared.
 */
export function ruleCheck(input) {
  const item = { ...input, per100g: input?.per100g ? { ...input.per100g } : null, unitGrams: { ...(input?.unitGrams || {}) } };
  const problems = [];
  const p = item.per100g;
  if (!p) return { item, problems: ["No per-100 g values."], failed: true };

  const values = ["calories", ...MACROS, "fiber"].map((k) => num(p[k]));
  if (values.some((v) => v < 0)) problems.push("A value is below zero.");
  if (MACROS.reduce((t, k) => t + num(p[k]), 0) > 102) problems.push("Protein, fat and carbs add up to more than 100 g per 100 g.");
  if (num(p.calories) > 900) problems.push("More than 900 kcal per 100 g; even oil is 884.");
  const failed = problems.length > 0;

  // Calories that don't match the macros: trust the macros (alcohol has calories of its own).
  const fromMacros = Math.round(atwater(p));
  if (!failed && !ALCOHOL.test(item.name || "") && Math.abs(num(p.calories) - fromMacros) > Math.max(25, 0.2 * fromMacros)) {
    problems.push(`Calories (${num(p.calories)}) didn't match the macros (${fromMacros}); used the macros.`);
    p.calories = fromMacros;
  }
  // Portion weights outside what that unit can weigh.
  for (const k of UNIT_KEYS) {
    const g = num(item.unitGrams[k]);
    if (item.unitGrams[k] !== undefined && (g < UNIT_RANGE[k][0] || g > UNIT_RANGE[k][1])) {
      problems.push(`One ${k} at ${g} g is not a real ${k}; dropped.`);
      delete item.unitGrams[k];
    }
  }
  // The serving's numbers must be its per-100 g numbers times its weight.
  const serving = !failed && servingFrom(item);
  if (serving && item.nutrition && Math.abs(num(item.nutrition.calories) - serving.calories) > Math.max(20, 0.15 * serving.calories)) {
    problems.push("The serving didn't match the per-100 g values; worked it out again.");
  }
  if (serving) item.nutrition = { ...(item.nutrition || {}), ...serving };
  return { item, problems, failed };
}

const REF_INDEX = new Map();
for (const f of REFERENCE.foods) for (const a of [f.key, ...(f.aliases || [])]) REF_INDEX.set(normName(a), f);

/** The reference row for a base food name: an exact name or alias match only (a near miss could be another food). */
export function findReference(base, foods = null) {
  const index = foods ? new Map(foods.flatMap((f) => [f.key, ...(f.aliases || [])].map((a) => [normName(a), f]))) : REF_INDEX;
  const n = normName(base);
  return (n && (index.get(n) || index.get(n.replace(/s$/, "")) || index.get(n.replace(/ fish$/, "")))) || null;
}

/** Per-100 g band a dish can fall in: the reference food, cooked by `method`. */
export function expectedRange(ref, method) {
  const kind = YIELD[ref.category] ? ref.category : "other";
  const [ylo, yhi] = YIELD[kind][method] || YIELD[kind].cooked;
  const [olo, ohi] = OIL[method] || OIL.raw;
  const b = ref.per100g;
  const protein = [b.protein * ylo * 0.85, b.protein * yhi * 1.15];
  const fat = [b.fat * ylo * 0.75 + olo, b.fat * yhi * 1.3 + ohi];
  const carbs = [Math.max(0, b.carbs * ylo * 0.8 - 2), b.carbs * yhi * 1.2 + 3]; // a little for spices and marinade
  const calories = [atwater({ protein: protein[0], fat: fat[0], carbs: carbs[0] }) * 0.9, atwater({ protein: protein[1], fat: fat[1], carbs: carbs[1] }) * 1.1];
  return Object.fromEntries(Object.entries({ calories, protein, fat, carbs }).map(([k, [lo, hi]]) => [k, [r1(lo), r1(hi)]]));
}

/** Layer 2. -> { within, off: [{ key, value, range }], per100g (pulled into the band) } */
export function referenceCheck(per100g, range) {
  const off = [];
  const fixed = { ...per100g };
  for (const k of MACROS) {
    const v = num(per100g[k]);
    if (v < range[k][0] || v > range[k][1]) { off.push({ key: k, value: v, range: range[k] }); fixed[k] = Math.round(clamp(v, range[k])); }
  }
  const kcal = num(per100g.calories);
  if (off.length || kcal < range.calories[0] || kcal > range.calories[1]) {
    if (!off.length) off.push({ key: "calories", value: kcal, range: range.calories });
    fixed.calories = Math.round(clamp(atwater(fixed), range.calories));
  }
  return { within: off.length === 0, off, per100g: fixed };
}

// The judge's typical per-100 g range against the dish's numbers (10% slack for rounding).
function judgeAgrees(per100g, range) {
  return ["calories", ...MACROS].filter((k) => Array.isArray(range?.[k])).every((k) => {
    const [lo, hi] = range[k].map(num);
    const v = num(per100g[k]);
    return v >= lo * 0.9 - 1 && v <= hi * 1.1 + 1;
  });
}

const sayOff = (o) => `${o.key === "calories" ? "Calories" : o.key[0].toUpperCase() + o.key.slice(1)} ${o.value}${o.key === "calories" ? " kcal" : " g"} is outside ${o.range[0]}-${o.range[1]}`;

/**
 * Checks one catalogue dish end to end. `judge(item)` asks a second AI and resolves to
 * { base, method, single, range: { calories: [lo, hi], protein, fat, carbs }, pieceGrams: [lo, hi] } or null.
 * Resolves to the dish with `check` set, or null when the judge was needed but didn't answer (try again later).
 */
export async function verifyDish(input, { judge, foods = null, now = new Date() } = {}) {
  const stamp = { at: now.toISOString(), v: CHECK_VERSION };
  const rules = ruleCheck(input);
  let item = rules.item;
  const notes = [...rules.problems];
  if (rules.failed) return { ...item, check: { status: "flagged", source: "rules", notes, ...stamp } };

  let facts = cleanFoodFacts(item);
  let opinion = null;
  const ask = async () => (opinion ??= (judge && (await judge(item).catch(() => null))) || null);
  if (!facts.method || facts.single === undefined) {
    if (!(await ask())) return null;
    facts = { ...cleanFoodFacts(opinion), ...facts };
  }
  // "Fish fry" said to be steamed: the facts are wrong, so don't trust a reference match on them.
  const methodClash = FRY_WORDS.test(item.name || "") && !/fry|curry/.test(facts.method || "");
  if (methodClash) notes.push(`Named like a fried dish but described as ${facts.method}.`);
  const ref = facts.single && !methodClash ? findReference(facts.base, foods) : null;

  let status, source;
  if (ref) {
    const range = expectedRange(ref, facts.method);
    const res = referenceCheck(item.per100g, range);
    source = ref.source;
    if (res.within) status = "verified";
    else {
      status = "corrected";
      notes.push(...res.off.map(sayOff), `Expected for ${ref.key}, ${facts.method.replace("_", " ")}.`);
      item = { ...item, per100g: res.per100g };
      stamp.was = input.per100g;
    }
  } else {
    if (!(await ask())) return null;
    source = "AI review";
    status = judgeAgrees(item.per100g, opinion.range) ? "checked" : "flagged";
    if (status === "flagged") notes.push(`A second AI expected about ${["calories", ...MACROS].filter((k) => Array.isArray(opinion.range?.[k])).map((k) => `${k} ${opinion.range[k].join("-")}`).join(", ")} per 100 g.`);
  }
  // A piece far from what the judge expects (the 100 g "piece" of fish): use the middle of its range.
  const pg = opinion?.pieceGrams;
  const piece = num(item.unitGrams?.piece);
  if (Array.isArray(pg) && piece && num(pg[0]) > 0 && (piece < num(pg[0]) * 0.8 || piece > num(pg[1]) * 1.2)) {
    const mid = Math.round((num(pg[0]) + num(pg[1])) / 2);
    notes.push(`One piece is about ${mid} g, not ${piece} g.`);
    item = { ...item, unitGrams: { ...item.unitGrams, piece: mid } };
    if (status === "verified") status = "corrected";
  }
  const serving = servingFrom(item);
  if (serving) item = { ...item, nutrition: { ...(item.nutrition || {}), ...serving } };
  return { ...item, ...facts, check: { status, source, ...(facts.base ? { base: facts.base } : {}), ...(facts.method ? { method: facts.method } : {}), notes, ...stamp } };
}

/** A search result with a checked catalogue entry's numbers, rescaled to the result's own serving. */
export function applyCheck(item, entry) {
  if (!entry?.check) return item;
  const merged = { ...item, per100g: entry.per100g, unitGrams: entry.unitGrams, check: entry.check };
  const serving = servingFrom(merged);
  return serving ? { ...merged, nutrition: { ...(item.nutrition || {}), ...serving } } : merged;
}
