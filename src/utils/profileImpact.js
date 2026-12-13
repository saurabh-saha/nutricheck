// What changing a profile detail (weight, height, age, sex) does to the numbers the app derives from it. Uses the app's own maths
// (bmrOf, planKeepingGoal, recommendedTargets, bmiOf, waterGoalOf), mirroring how useGoals recomputes targets after an edit.
import { bmrOf, goalWeightRange, planKeepingGoal, recommendedTargets, withCarbs } from "./goals.js";
import { bmiOf } from "./nutritionHistory.jsx";
import { waterGoalOf, fmtWater } from "./waterMath.js";
import { inBodyRange, BODY_RANGES } from "./bodyRanges.js";

const num = (v) => Number(v) || 0;
const FIELD_LABEL = { weight: "weight", height: "height", age: "age", sex: "sex" };

/** Plausibility: the same bounds as the existing field validation. Returns a message, or "" when fine. Sex is always fine. */
export function implausible(field, value) {
  if (field === "sex") return "";
  if (inBodyRange(field, value)) return "";
  const { min, max, unit } = BODY_RANGES[field];
  return `${FIELD_LABEL[field][0].toUpperCase()}${FIELD_LABEL[field].slice(1)} must be ${min} to ${max} ${unit}. This value can't be applied.`;
}

function derive(state, patch) {
  const profile = { age: num(state.age), sex: state.sex, height: num(state.height), weight: num(state.weight), activityLevel: num(state.activityLevel) || 1.375, ...patch };
  const goalWeight = state.followWeight && "weight" in patch ? patch.weight : state.goalWeight;
  const range = goalWeightRange(profile);
  const gw = Math.min(range.max, Math.max(range.min, num(goalWeight) || profile.weight));
  const { plan } = planKeepingGoal(profile, gw, state.pace, { savedGoal: state.savedGoal, savedGoalWeight: state.savedGoalWeight });
  const calories = plan?.calories ?? null;
  const baseTargets = state.targets;
  const targets = calories === null ? null : state.custom && baseTargets ? withCarbs({ ...baseTargets, calories }) : recommendedTargets(calories);
  return {
    bmr: bmrOf(profile) === null ? null : Math.round(bmrOf(profile)),
    targets,
    bmi: bmiOf(profile.height, profile.weight),
    water: waterGoalOf({ waterGoal: state.waterGoal, weight: profile.weight }),
  };
}

/**
 * state: { age, sex, height, weight, activityLevel, goalWeight, followWeight, pace, savedGoal, savedGoalWeight, targets, custom, waterGoal }
 * patch: { weight } | { height } | { age } | { sex }, already numbers (sex a string).
 * Returns { rows: [{ key, label, from, to }] (only what changes), calorieNeedDelta, bmr: { from, to } }.
 */
export function profileImpact(state, patch) {
  const before = derive(state, {});
  const after = derive(state, patch);
  // The page shows saved targets until an edit; "before" is what it shows now.
  const shown = state.targets || before.targets;
  const rows = [];
  const add = (key, label, from, to, fmt = (v) => v) => { if (from !== to && from !== null && to !== null && fmt(from) !== fmt(to)) rows.push({ key, label, from: fmt(from), to: fmt(to) }); };
  add("bmr", "Resting energy (BMR)", before.bmr, after.bmr, (v) => `${v.toLocaleString()} kcal`);
  if (shown && after.targets) {
    add("calories", "Daily calories", shown.calories, after.targets.calories, (v) => `${v.toLocaleString()} kcal`);
    add("protein", "Protein", shown.protein, after.targets.protein, (v) => `${v} g`);
    add("carbs", "Carbs", shown.carbs, after.targets.carbs, (v) => `${v} g`);
    add("fat", "Fat", shown.fat, after.targets.fat, (v) => `${v} g`);
    add("fiber", "Fiber", shown.fiber, after.targets.fiber, (v) => `${v} g`);
  }
  add("bmi", "BMI", before.bmi, after.bmi, (v) => v.toFixed(1));
  add("water", "Water goal", before.water, after.water, (v) => fmtWater(v));
  return {
    rows,
    bmr: { from: before.bmr, to: after.bmr },
    calorieNeedDelta: before.bmr !== null && after.bmr !== null ? after.bmr - before.bmr : 0,
  };
}

/** Plain-words lines for the dialog: what the change is and what it does. */
export function impactText(field, from, to, impact) {
  const d = impact.calorieNeedDelta;
  const about = Math.abs(d) >= 1 ? `${d > 0 ? "raises" : "lowers"} your estimated daily calorie need by about ${Math.abs(d).toLocaleString()} kcal (BMR ${impact.bmr.from?.toLocaleString()} to ${impact.bmr.to?.toLocaleString()})` : "does not change your estimated calorie need";
  const lines = [];
  if (field === "sex") {
    lines.push(`Changing ${from} to ${to} ${about}.`);
    lines.push("This is used only for calorie and nutrient estimates.");
  } else if (field === "age") lines.push(`Changing your age from ${from} to ${to} ${about}.`);
  else if (field === "height") lines.push(`Changing your height from ${from} cm to ${to} cm ${about}, and changes your BMI.`);
  else lines.push(`Changing your weight from ${from} kg to ${to} kg ${about}, and changes your BMI and goals. It also sets your weight to "updated today".`);
  lines.push("Past days are compared with your current goals, so they will show against the new numbers.");
  return lines;
}

export const BIG_WEIGHT_JUMP_KG = 3;

/** One dialog for several changed fields (F-727): what each is, what they do together, and "Is this right?" for a weight jump over 3 kg. */
export function combinedImpactText(changes, impact) {
  const parts = changes.map((c) => (c.field === "sex" ? `sex ${c.from} to ${c.to}` : `${c.field} ${c.from} to ${c.to} ${c.field === "weight" ? "kg" : c.field === "height" ? "cm" : "years"}`));
  const d = impact.calorieNeedDelta;
  const lines = [`You are changing ${parts.join(", ")}.`];
  if (Math.abs(d) >= 1) lines.push(`Together this ${d > 0 ? "raises" : "lowers"} your estimated daily calorie need by about ${Math.abs(d).toLocaleString()} kcal.`);
  const w = changes.find((c) => c.field === "weight");
  if (w) lines.push("Your weight is saved as today's check-in.");
  lines.push("Past days are compared with your current goals, so they will show against the new numbers.");
  return lines;
}

/** "Is this right?" line when a new weight is more than 3 kg from the last one, else "". */
export function weightJumpLine(from, to) {
  const d = Number(to) - Number(from);
  if (!(Number(from) > 0) || Math.abs(d) <= BIG_WEIGHT_JUMP_KG) return "";
  return `Is this right? ${to} kg is ${Math.round(Math.abs(d) * 10) / 10} kg ${d > 0 ? "more" : "less"} than your last weigh-in (${from} kg).`;
}
