// How far outside the range a result is, and when it deserves a red "talk to a doctor soon" notice.
// These limits are illustrative and general. They are NOT a clinical triage tool: have a clinician review them before release.
import { flagOf, deviation } from "./markers.js";
import { unitWarning } from "./paste.js";

/** A result this far past the range edge (but not severe) gets a gentle "worth mentioning" note: 10% beyond the nearest limit. */
export const MENTION_DEVIATION = 0.10;
/** With no explicit limit for a marker: severe when a high value reaches 2x the upper limit, or a low one falls to half the lower limit. */
export const SEVERE_HIGH_MULTIPLE = 2;
export const SEVERE_LOW_FRACTION = 0.5;

// Explicit "clearly severe" limits, in the catalogue's own unit. Used only when the result is in that unit.
export const CRITICAL = {
  hemoglobin: { low: 8 }, platelets: { low: 50, high: 1000 }, hba1c: { high: 9 }, glucose_fasting: { high: 250 },
  ldl: { high: 190 }, total_cholesterol: { high: 300 }, triglycerides: { high: 500 }, uric_acid: { high: 12 },
  tsh: { low: 0.1, high: 10 }, vitamin_d: { low: 10 }, vitamin_b12: { low: 150 }, calcium: { low: 7, high: 12 },
  sodium: { low: 125, high: 155 }, potassium: { low: 3, high: 6 },
};

/** { level: "severe" | "mention" | "none", direction: "low" | "high" | null } for one marker, from its numbers. */
export function severityOf(marker) {
  const flag = flagOf(marker.value, marker.low, marker.high);
  if (flag !== "low" && flag !== "high") return { level: "none", direction: null };
  const explicit = CRITICAL[marker.key]?.[flag];
  const useExplicit = explicit != null && unitWarning(marker.key, marker.unit) === null;
  let severe;
  if (useExplicit) severe = flag === "low" ? marker.value < explicit : marker.value >= explicit;
  else severe = flag === "low" ? marker.low > 0 && marker.value <= marker.low * SEVERE_LOW_FRACTION : marker.high > 0 && marker.value >= marker.high * SEVERE_HIGH_MULTIPLE;
  if (severe) return { level: "severe", direction: flag };
  return { level: deviation(marker) >= MENTION_DEVIATION ? "mention" : "none", direction: flag };
}
