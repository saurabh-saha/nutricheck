// Daily nutrient targets for food, and how a lab report nudges them.
// Base values are rounded general adult reference intakes (WHO, US NIH, EFSA ranges). They are for food, not dosing advice.
import { overrideOf } from "./targetOverrides.js";
import { flagOf, inSentence } from "./markers.js";
import { extraTargets } from "../nutrientExtras.js";
import { COPY } from "./copy.js";

// key: the field an entry's nutrition would use if a lookup ever supplies it. tag: the food tag for "good sources" (foodTags.js).
export const MICROS = [
  { key: "iron", label: "Iron", unit: "mg", male: 11, female: 16, tag: "iron" },
  { key: "calcium", label: "Calcium", unit: "mg", male: 1000, female: 1000, tag: "calcium" },
  { key: "vitaminD", label: "Vitamin D", unit: "µg", male: 15, female: 15, tag: "vitD" },
  { key: "vitaminB12", label: "Vitamin B12", unit: "µg", male: 2.4, female: 2.4, tag: "b12" },
  { key: "vitaminC", label: "Vitamin C", unit: "mg", male: 90, female: 75, tag: "vitC" },
  { key: "potassium", label: "Potassium", unit: "mg", male: 3500, female: 3500, tag: "potassium" },
  { key: "sodium", label: "Sodium", unit: "mg", male: 2000, female: 2000, cap: true, tag: null },
  { key: "magnesium", label: "Magnesium", unit: "mg", male: 400, female: 310, tag: "magnesium" },
  { key: "zinc", label: "Zinc", unit: "mg", male: 11, female: 8, tag: "zinc" },
];

export const MACROS = [
  { key: "protein", label: "Protein", unit: "g", bar: "bg-emerald-500" },
  { key: "carbs", label: "Carbs", unit: "g", bar: "bg-amber-400" },
  { key: "fat", label: "Fat", unit: "g", bar: "bg-rose-400" },
  { key: "fiber", label: "Fibre", unit: "g", bar: "bg-lime-500" },
  { key: "sugar", label: "Sugar", unit: "g", bar: "bg-pink-400", cap: true },
];

export const RAISE = 1.25; // a low result raises the food target by a quarter
export const FIBRE_BOOST_G = 5;

const lowOf = (markers, ...keys) => {
  const hit = (markers || []).find((m) => keys.includes(m.key) && flagOf(m.value, m.low, m.high) === "low");
  return hit || null;
};
const highOf = (markers, ...keys) => (markers || []).find((m) => keys.includes(m.key) && flagOf(m.value, m.low, m.high) === "high") || null;

/**
 * Micro targets for a person ({ sex }) given their latest markers.
 * Returns [{ ...micro, target, base, raisedBecause|null }] (a cap, like sodium, is a limit not a goal).
 */
export function microTargets(person, markers, overrides = null) {
  const sex = person?.sex === "female" ? "female" : "male";
  const raise = {
    iron: lowOf(markers, "ferritin", "iron", "hemoglobin"),
    vitaminD: lowOf(markers, "vitamin_d"),
    vitaminB12: lowOf(markers, "vitamin_b12"),
  };
  return MICROS.map((m) => {
    const base = m[sex];
    const why = raise[m.key];
    const suggested = why ? Math.round(base * RAISE * 10) / 10 : base;
    const o = overrideOf(m.key, overrides);
    return { ...m, base, suggested, edited: o !== null && o !== suggested, target: o ?? suggested, raisedBecause: why ? COPY.reason.microRaised(inSentence(why.name)) : null };
  });
}

/** Macro targets: the person's own daily goals, with the fibre goal raised when cholesterol is high. Sugar: under 10% of calories (a limit). */
export function macroTargets(intake, markers) {
  const high = highOf(markers, "ldl", "total_cholesterol", "non_hdl");
  const out = { ...intake };
  let fiberWhy = null;
  if (high && Number.isFinite(out.fiber)) { out.fiber = out.fiber + FIBRE_BOOST_G; fiberWhy = COPY.reason.fibreRaised(inSentence(high.name), FIBRE_BOOST_G); }
  out.sugar = Math.round(((intake?.calories || 2000) * 0.1) / 4);
  return { targets: out, fiberWhy };
}

/**
 * The goals actually used for the day: the person's own goals with the report's fibre raise applied.
 * One place for the number, so Goals, the Nutrition bars and the lab-report card all show the same fibre target.
 * -> { intake, fiberBase, fiberRaise, fiberWhy }
 */
export function effectiveIntake(intake, markers) {
  const { targets, fiberWhy } = macroTargets(intake, markers);
  const { sugar: _sugar, ...rest } = targets;
  return { intake: rest, fiberBase: intake?.fiber, fiberRaise: fiberWhy ? FIBRE_BOOST_G : 0, fiberWhy };
}

/**
 * The targets the Nutrition page reads, in one place: the Goals page names these same numbers as "used on Nutrition".
 * -> { fiber, sugar, saturatedFat, omega3 } (grams) plus the reasons.
 */
export function effectiveTargets({ intake, sex = null, markers = [], nameOf = (m) => m.name, overrides = null } = {}) {
  const eff = effectiveIntake(intake, markers);
  const extra = extraTargets({ calories: intake?.calories || 2000, sex, markers, nameOf, overrides });
  return { fiber: eff.intake.fiber, fiberBase: eff.fiberBase, fiberRaise: eff.fiberRaise, fiberWhy: eff.fiberWhy, sugar: extra.sugar.amount, saturatedFat: extra.saturatedFat.amount, omega3: extra.omega3.amount, extra };
}
