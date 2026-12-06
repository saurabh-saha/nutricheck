// Decides whether a food in src/data/calorieFoods.js is safe to publish on a public page.
// Pure (no browser or Netlify APIs): the build script and the tests share it. It reuses the app's own checks
// (src/utils/nutritionCheck.js) and adds a plausible range for each food group, because the reference table
// only covers a few base foods so far.
//
//   1. ruleCheck: calories match the macros, nothing over 100 g per 100 g, sane portion weights. A page is only
//      published when the rules find NOTHING to repair; a repair means the number in the data file is wrong.
//   2. Reference band: when the food names a base + method and the reference row is `reviewed`, the numbers must be
//      inside the band `expectedRange` gives for that cooking method.
//   3. Group band: calories, protein and fat must be plausible for the food group (a roti can't be 40 kcal).
import REFERENCE from "../data/referenceFoods.json" with { type: "json" };
import { ruleCheck, findReference, expectedRange, referenceCheck } from "./nutritionCheck.js";

// Plausible per-100 g ranges by group (wide: they catch typos and wrong units, not small differences).
export const GROUP_BANDS = {
  bread: { calories: [230, 420], protein: [4.5, 14], fat: [0.5, 22] },
  rice: { calories: [95, 190], protein: [1.5, 9], fat: [0, 9] },
  tiffin: { calories: [50, 330], protein: [1.5, 12], fat: [0, 20] },
  dal: { calories: [55, 175], protein: [2.5, 8], fat: [0, 10] },
  paneer: { calories: [140, 300], protein: [5, 20], fat: [8, 26] },
  egg: { calories: [100, 210], protein: [6, 14], fat: [4, 16] },
  chicken: { calories: [120, 270], protein: [10, 33], fat: [2, 16] },
  seafood: { calories: [80, 230], protein: [9, 27], fat: [0, 14] },
  meat: { calories: [110, 220], protein: [10, 22], fat: [4, 16] },
  sabzi: { calories: [30, 150], protein: [0.8, 5], fat: [0.5, 9] },
  dairy: { calories: [15, 110], protein: [0.8, 4.5], fat: [0, 5] },
  fat: { calories: [250, 900], protein: [0, 1], fat: [0, 100] },
  fruit: { calories: [15, 300], protein: [0, 3], fat: [0, 1.5] },
  nuts: { calories: [250, 700], protein: [2, 30], fat: [0, 70] },
  sweet: { calories: [100, 400], protein: [1, 8], fat: [1, 15] },
  other: { calories: [10, 420], protein: [0, 55], fat: [0, 20] },
};

const KINDS = ["piece", "bowl", "plate", "cup"]; // the units ruleCheck knows weights for
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

/**
 * -> { ok, problems: [plain sentences], checks: ["rules", "group", "reference"] (those that ran and passed) }
 * ok only when there are no problems.
 */
export function checkFood(food, { referenceFoods = REFERENCE.foods } = {}) {
  const problems = [];
  const checks = [];
  const p = food.per100g;
  if (!p) return { ok: false, problems: ["No per-100 g values."], checks };

  const base = ruleCheck({ name: food.name, per100g: p, unitGrams: {} });
  if (base.failed || base.problems.length) problems.push(...base.problems.map((t) => `Rules: ${t}`));
  for (const x of food.servings) {
    if (!(x.grams > 0)) problems.push(`Serving "${x.label}" has no weight.`);
    if (KINDS.includes(x.kind)) {
      const r = ruleCheck({ name: food.name, per100g: p, unitGrams: { [x.kind]: x.grams } });
      if (r.problems.length) problems.push(...r.problems.map((t) => `Serving "${x.label}": ${t}`));
    }
  }
  if (Number(p.fiber) > Number(p.carbs)) problems.push("Fibre is more than the carbohydrate.");
  if (!problems.length) checks.push("rules");

  const band = GROUP_BANDS[food.group];
  if (!band) problems.push(`Unknown food group "${food.group}".`);
  else {
    const before = problems.length;
    for (const k of ["calories", "protein", "fat"]) {
      if (!inRange(Number(p[k]), band[k])) problems.push(`${k} ${p[k]} is outside the usual ${band[k][0]}-${band[k][1]} for ${food.group}.`);
    }
    if (problems.length === before) checks.push("group");
  }

  if (food.base) {
    const ref = findReference(food.base, referenceFoods);
    if (!ref || !ref.reviewed) {
      // No reviewed reference row: not an error, the food just doesn't get the reference check.
    } else {
      const res = referenceCheck(p, expectedRange(ref, food.method || "raw"));
      if (res.within) checks.push("reference");
      else problems.push(...res.off.map((o) => `Reference (${ref.key}, ${food.method}): ${o.key} ${o.value} is outside ${o.range[0]}-${o.range[1]}.`));
    }
  }
  return { ok: problems.length === 0, problems, checks };
}

/** Splits the catalogue into { published: [{ food, checks }], excluded: [{ food, problems }] }. */
export function selectPublishable(foods, opts) {
  const published = [];
  const excluded = [];
  const seen = new Set();
  for (const food of foods) {
    const res = checkFood(food, opts);
    const problems = [...res.problems];
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(food.slug || "")) problems.push(`Slug "${food.slug}" is not lowercase words joined by hyphens.`);
    if (seen.has(food.slug)) problems.push(`Duplicate slug "${food.slug}".`);
    seen.add(food.slug);
    if (problems.length) excluded.push({ food, problems });
    else published.push({ food, checks: res.checks });
  }
  return { published, excluded };
}
