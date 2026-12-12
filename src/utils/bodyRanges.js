// The body values we accept (onboarding and the Profile page use the same ones), and the message for one that is outside them.
export const BODY_RANGES = {
  age: { min: 13, max: 100, label: "Age", unit: "years", below: "NutriCheck is for ages 13 and up" },
  height: { min: 100, max: 250, label: "Height", unit: "cm" },
  weight: { min: 20, max: 300, label: "Weight", unit: "kg" },
};

/** True when `value` is a number inside the field's range. */
export const inBodyRange = (key, value) => {
  const { min, max } = BODY_RANGES[key];
  const n = Number(value);
  return value !== "" && value !== null && value !== undefined && Number.isFinite(n) && n >= min && n <= max;
};

/**
 * The message for a field, or "" when it is fine or still empty. `badInput`: the browser holds text it could not read
 * as a number ("abc", "e"), which a number box reports as an empty value.
 */
export function bodyFieldError(key, value, badInput = false) {
  const { min, max, unit, below } = BODY_RANGES[key];
  if (badInput) return `Enter ${min}–${max} ${unit}`;
  if (value === "" || value === null || value === undefined) return "";
  if (inBodyRange(key, value)) return "";
  const n = Number(value);
  if (Number.isFinite(n) && n < min && below) return below;
  return `Enter ${min}–${max} ${unit}`;
}
