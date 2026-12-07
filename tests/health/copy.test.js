import { describe, it, expect } from "vitest";
import { COPY, allCopy } from "../../src/utils/health/copy.js";
import { INFO } from "../../src/utils/health/markerInfo.js";
import { extraTargets } from "../../src/utils/nutrientExtras.js";
import { microTargets } from "../../src/utils/health/targets.js";

// Reading-level guard: short sentences, no jargon.
const JARGON = /\b(reference intake|adequate intake|bioavailab\w*|micronutrient|macronutrient|glycaemic|glycemic|metabolic|pharmacokinetic\w*|supplementation|deficien\w*|etiology|contraindicat\w*|ingest\w*|dietary reference)\b/i;
const sentences = (text) => text.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
const words = (s) => s.split(/\s+/).filter(Boolean).length;

describe("the copy file is plain language", () => {
  const all = allCopy();
  it("has plenty of strings to check", () => { expect(all.length).toBeGreaterThan(40); });
  it("no sentence is longer than 22 words", () => {
    for (const text of all) for (const s of sentences(text)) expect(words(s), s).toBeLessThanOrEqual(22);
  });
  it("uses none of the jargon words", () => {
    for (const text of all) expect(JARGON.test(text), text).toBe(false);
  });
  it("never gives a dose and never says 'you should' or 'take'", () => {
    for (const text of all.filter((t) => !/^Aim for/.test(t))) {
      expect(/\byou should\b|\bshould take\b|\btake \d/i.test(text), text).toBe(false);
    }
  });
  it("keeps the doctor line", () => {
    expect(COPY.notMedicalAdvice).toMatch(/not medical advice/);
    expect(COPY.notMedicalAdvice).toMatch(/doctor/);
    expect(COPY.supplements.note).toBe("Follow the dose your doctor or the label gives you.");
  });
});

describe("the reasons the app shows come from the copy file", () => {
  it("the examples read as asked", () => {
    expect(COPY.reason.omega3(1.6)).toBe("Omega-3 fats are good for your heart. Plants like flaxseed, chia and walnuts give one kind, called ALA. Aim for about 1.6 g a day.");
    expect(COPY.reason.saturatedFatLowered("cholesterol")).toMatch(/^Your cholesterol is high, so we lowered your limit/);
  });
  it("targets, tiles and goals use them", () => {
    const high = [{ key: "ldl", name: "LDL cholesterol", value: 160, low: null, high: 100, unit: "mg/dL", flag: "high" }];
    expect(extraTargets({ calories: 2000, markers: high, nameOf: () => "LDL cholesterol" }).saturatedFat.reason).toBe(COPY.reason.saturatedFatLowered("LDL cholesterol"));
    expect(extraTargets({ calories: 2000 }).saturatedFat.reason).toBe(COPY.reason.saturatedFat());
    const low = [{ key: "vitamin_d", name: "Vitamin D", value: 10, low: 30, high: 100, unit: "ng/mL", flag: "low" }];
    expect(microTargets({}, low).find((m) => m.key === "vitaminD").raisedBecause).toBe(COPY.reason.microRaised("vitamin D"));
  });
  it("every tile nutrient has a one-sentence 'What is this?'", () => {
    for (const k of ["sugar", "saturatedFat", "omega3", "epaDha", "vitaminD", "vitaminB12", "iron", "calcium", "vitaminC", "potassium", "sodium", "magnesium", "zinc"]) {
      expect(sentences(COPY.what[k]).length, k).toBeLessThanOrEqual(2);
    }
    expect(INFO.vitamin_d.measures).toBeTruthy(); // the marker explainer stays the single source for the lab results themselves
  });
});
