// How far outside the range a result is, and when it deserves a red "talk to a doctor soon" notice.
// These limits are illustrative and general. They are NOT a clinical triage tool: have a clinician review them before release.
import { flagOf, deviation } from "./markers.js";
import { unitWarning } from "./paste.js";

/** A result this far past the range edge (but not severe) gets a gentle "worth mentioning" note: 10% beyond the nearest limit. */
export const MENTION_DEVIATION = 0.10;

// The ONLY source of a red notice: explicit "clearly severe" limits per marker, in the catalogue's own unit and used only when the result
// is in that unit. A marker with no entry here (every derived ratio, for example) can be flagged "worth mentioning" but never red,
// whatever its printed range says: ranges differ between labs and a misread range must not alarm anyone.
export const CRITICAL = {
  hemoglobin: { low: 8 }, platelets: { low: 50, high: 1000 }, hba1c: { high: 9 }, glucose_fasting: { high: 250 },
  ldl: { high: 190 }, total_cholesterol: { high: 300 }, triglycerides: { high: 500 }, uric_acid: { high: 12 },
  tsh: { low: 0.1, high: 10 }, vitamin_d: { low: 10 }, vitamin_b12: { low: 150 }, calcium: { low: 7, high: 12 },
  sodium: { low: 125, high: 155 }, potassium: { low: 3, high: 6 },
  ferritin: { low: 5 }, sgpt: { high: 200 }, sgot: { high: 200 }, creatinine: { high: 3 }, urea: { high: 120 },
};

/** { level: "severe" | "mention" | "none", direction: "low" | "high" | null } for one marker, from its numbers. */
export function severityOf(marker) {
  const flag = flagOf(marker.value, marker.low, marker.high);
  if (flag !== "low" && flag !== "high") return { level: "none", direction: null };
  const explicit = CRITICAL[marker.key]?.[flag];
  if (explicit != null && unitWarning(marker.key, marker.unit) === null && (flag === "low" ? marker.value < explicit : marker.value >= explicit)) return { level: "severe", direction: flag };
  return { level: deviation(marker) >= MENTION_DEVIATION ? "mention" : "none", direction: flag };
}
