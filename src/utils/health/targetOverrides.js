// The person's own edits to the sugar, saturated fat, omega-3 and vitamin/mineral targets. Saved with their goals (as `nutrients` on the intake
// and `nutrientTargets` on the profile). extraTargets and microTargets read them here, so Goals, the Nutrition tiles, rings and chart all use
// the same edited number. No imports: both target modules use this one.

// key -> { min, max, step } so a limit can never be zero and a slider stays sensible.
export const NUTRIENT_LIMITS = {
  sugar: { min: 10, max: 100, step: 1 },
  saturatedFat: { min: 5, max: 40, step: 1 },
  omega3: { min: 0.5, max: 5, step: 0.1 },
  iron: { min: 5, max: 45, step: 1 },
  calcium: { min: 300, max: 2500, step: 50 },
  vitaminD: { min: 2, max: 50, step: 1 },
  vitaminB12: { min: 1, max: 10, step: 0.1 },
  vitaminC: { min: 30, max: 500, step: 5 },
  potassium: { min: 1500, max: 5000, step: 100 },
  sodium: { min: 500, max: 3500, step: 50 },
  magnesium: { min: 100, max: 700, step: 10 },
  zinc: { min: 3, max: 40, step: 1 },
};

const clamp = (key, v) => Math.min(NUTRIENT_LIMITS[key].max, Math.max(NUTRIENT_LIMITS[key].min, v));
const tidy = (v) => Math.round(v * 100) / 100;

/** Anything -> a clean { key: number } with only known keys, finite numbers and values inside their limits. Old data without it gives {}. */
export function cleanNutrients(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const key of Object.keys(NUTRIENT_LIMITS)) {
    const v = raw[key];
    if (typeof v === "number" && Number.isFinite(v)) out[key] = tidy(clamp(key, v));
  }
  return out;
}

let current = {};
/** Set from the saved goals when they load or change (ProfileContext). */
export const setTargetOverrides = (raw) => { current = cleanNutrients(raw); };
export const getTargetOverrides = () => current;
/** The override for one key, or null. `overrides` (when a page passes its own unsaved edits) wins over the saved ones. */
export const overrideOf = (key, overrides) => { const o = overrides ? cleanNutrients(overrides) : current; return Number.isFinite(o[key]) ? o[key] : null; };
