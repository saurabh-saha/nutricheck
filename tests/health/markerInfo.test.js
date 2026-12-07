import { describe, it, expect } from "vitest";
import { CATALOGUE, keyFor } from "../../src/utils/health/markers.js";
import { INFO, infoFor, UNKNOWN } from "../../src/utils/health/markerInfo.js";
import { ICONS, IMPACT_TONE } from "../../src/utils/health/markerIcons.js";
import { RULES } from "../../src/utils/health/rules.js";

const GROUPS = ["Blood count", "Iron studies", "Blood sugar", "Cholesterol and lipids", "Liver", "Kidney", "Thyroid", "Vitamins", "Electrolytes and minerals", "Inflammation", "Urine", "Hormones"];
// Words that would turn education into a diagnosis, a treatment or a dose.
const DENY = /\b(doses?|dosage|supplement\w*|tablets?|capsules?|prescri\w*|treat\w*|cures?|diagnos\w*|therapy|you have|you are|you should|you must|diabet\w*|an(a)?emi\w*|cancer\w*|leuk\w*|gout|hypothyroid\w*|hyperthyroid\w*|kidney failure|liver disease|fatty liver)\b|\d\s?(mg|mcg|µg|iu|ml)\b/i;

describe("marker explanations are complete", () => {
  it("every marker in the catalogue has an entry with every field the explainer shows", () => {
    for (const c of CATALOGUE) {
      const e = INFO[c.key];
      expect(e, c.key).toBeTruthy();
      expect(ICONS[e.icon], `${c.key} icon ${e.icon}`).toBeTruthy();
      expect(IMPACT_TONE[e.impact], `${c.key} impact ${e.impact}`).toBeTruthy();
      for (const f of ["measures", "high", "low", "why", "food"]) expect(typeof e[f] === "string" && e[f].length > 5, `${c.key}.${f}`).toBe(true);
    }
  });
  it("there is no entry for a marker that is not in the catalogue", () => {
    const keys = new Set(CATALOGUE.map((c) => c.key));
    for (const k of Object.keys(INFO)) expect(keys.has(k), k).toBe(true);
  });
  it("every catalogue marker is in a real group, and the groups the list shows exist", () => {
    for (const c of CATALOGUE) expect(GROUPS, c.key).toContain(c.group);
    for (const g of GROUPS) expect(CATALOGUE.some((c) => c.group === g), g).toBe(true);
  });
  it("covers the markers typical Indian reports have, under their real names", () => {
    const names = ["Hemoglobin", "RBC Count", "PCV", "MCV", "MCH", "MCHC", "RDW (CV)", "TLC", "Neutrophils", "Lymphocytes", "Absolute Neutrophils Count", "Platelet Count", "Mean Platelet Volume (MPV)", "PDW", "P-LCR", "PCT", "ESR", "HbA1c", "Estimated Average Glucose", "Glucose Fasting", "Total Cholesterol", "LDL Cholesterol", "HDL Cholesterol", "Triglycerides", "V.L.D.L Cholesterol", "Non HDL Cholesterol", "SGOT/AST", "SGPT/ALT", "Alkaline Phosphatase", "Bilirubin Total", "Total Protein", "Albumin", "Creatinine", "Blood Urea", "Bun", "Uric Acid", "TSH", "T3", "T4", "Vitamin D", "Vitamin B12", "Iron", "TIBC", "Transferrin Saturation", "Ferritin", "Calcium", "Sodium", "Potassium", "Chloride", "CRP"];
    for (const n of names) expect(keyFor(n).startsWith("other:"), n).toBe(false);
  });
  it("an unknown marker gets a generic entry that still has an icon and a safe line", () => {
    const u = infoFor("other:something");
    expect(u).toBe(UNKNOWN);
    expect(ICONS[u.icon]).toBeTruthy();
    expect(u.measures).toMatch(/no explanation/i);
    expect(u.unknown).toBe(true);
  });
});

describe("no dosing, treatment or diagnosis words", () => {
  it("none of the texts use them", () => {
    for (const [k, e] of Object.entries(INFO)) for (const f of ["measures", "high", "low", "why", "food"]) expect(DENY.test(e[f]), `${k}.${f}: ${e[f]}`).toBe(false);
  });
  it("the denylist does catch what it should", () => {
    for (const bad of ["Take 500 mg a day", "a supplement of iron", "this is diabetes", "you have anaemia", "the dose", "treatment", "a diagnosis"]) expect(DENY.test(bad), bad).toBe(true);
  });
  it("wording stays neutral: high and low lines hedge", () => {
    for (const [k, e] of Object.entries(INFO)) for (const f of ["high", "low"]) expect(/\b(often|can|may|usually|rarely|read|moves|goes|worth|larger|smaller|more|less|slightly|higher|lower|a )\b/i.test(e[f]), `${k}.${f}`).toBe(true);
  });
  it("a marker with a food rule points to its food focus, and one without says there is no food advice", () => {
    const withRule = new Set(RULES.map((r) => r.marker));
    for (const k of withRule) expect(INFO[k].food.length, k).toBeGreaterThan(10);
    expect(INFO.ldl.food).toMatch(/fibre/);
    expect(INFO.platelets.food).toMatch(/no food advice/i);
  });
});
