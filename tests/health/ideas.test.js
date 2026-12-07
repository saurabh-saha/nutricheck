import { describe, it, expect } from "vitest";
import { supplementIdeas, IDEA_RULES } from "../../src/utils/health/supplementIdeas.js";
import { doctorQuestions, plainSummary } from "../../src/utils/health/doctorQuestions.js";
import { guidanceFor } from "../../src/utils/health/rules.js";
import { COPY } from "../../src/utils/health/copy.js";

// Made-up results. Vitamin D 22 against a usual 30 to 100 is low but not severe (the red limit is under 10).
const m = (key, name, value, low, high, unit = "u") => ({ key, name, value, low, high, unit, flag: value < low ? "low" : value > high ? "high" : "normal" });
const markers = [m("vitamin_d", "Vitamin D", 22, 30, 100, "ng/mL"), m("ferritin", "Ferritin", 15, 30, 400, "ng/mL"), m("ldl", "LDL cholesterol", 130, null, 100, "mg/dL"), m("calcium", "Calcium", 7.5, 8.5, 10.5, "mg/dL")];
// Words that would turn a question into advice: doses, units, "take", "should", brands.
const BAD = /\b(take|should|must|dose|dosage|brand|tablet|capsule|daily for|weeks?|months?)\b|\d\s?(mg|mcg|µg|iu|g)\b/i;

describe("worth asking your doctor about", () => {
  const out = supplementIdeas(markers, []);
  it("comes from the results: vitamin D, iron, omega-3 and calcium here, each with the plain reason", () => {
    expect(out.ideas.map((i) => i.id).sort()).toEqual(["calcium", "iron", "omega3", "vitaminD"]);
    expect(out.ideas.find((i) => i.id === "vitaminD").reason).toBe("Your vitamin D is low.");
    expect(out.ideas.find((i) => i.id === "omega3").reason).toBe("Your LDL cholesterol is high.");
    expect(out.ideas[0].often).toBe("Doctors often look at food, sunlight and sometimes a supplement.");
  });
  it("iron says it is only worth adding after a doctor has checked; iron, vitamin D and calcium carry the interaction caution", () => {
    expect(out.ideas.find((i) => i.id === "iron").note).toMatch(/after a doctor has checked/);
    for (const id of ["iron", "vitaminD", "calcium"]) expect(out.ideas.find((i) => i.id === id).caution).toMatch(/medicines/);
    expect(out.ideas.find((i) => i.id === "omega3").caution).toBeNull();
  });
  it("no dose, unit, 'take' or 'should' anywhere in what is shown", () => {
    for (const i of out.ideas) for (const t of [i.reason, i.often, i.note, i.caution].filter(Boolean)) expect(BAD.test(t), t).toBe(false);
    for (const t of [COPY.ideas.heading, COPY.ideas.intro, COPY.ideas.add, COPY.ideas.severe]) expect(BAD.test(t), t).toBe(false);
  });
  it("a severe value never produces a supplement idea, only 'talk to your doctor soon'", () => {
    const worse = [m("vitamin_d", "Vitamin D", 6, 30, 100, "ng/mL"), m("ferritin", "Ferritin", 3, 30, 400, "ng/mL")];
    const r = supplementIdeas(worse, []);
    expect(r.ideas).toEqual([]);
    expect(r.severe.map((x) => x.marker.key).sort()).toEqual(["ferritin", "vitamin_d"]);
    expect(r.severe[0].text).toBe("Please talk to your doctor soon.");
  });
  it("an idea disappears once that supplement is logged", () => {
    const logged = [{ nutrient: "vitaminD" }];
    expect(supplementIdeas(markers, logged).ideas.map((i) => i.id)).not.toContain("vitaminD");
    expect(supplementIdeas(markers, [{ nutrient: "omega3" }, { nutrient: "iron" }, { nutrient: "calcium" }, { nutrient: "vitaminD" }]).ideas).toEqual([]);
  });
  it("normal results give nothing, and every rule has a marker list and a side", () => {
    expect(supplementIdeas([m("vitamin_d", "Vitamin D", 50, 30, 100)], []).ideas).toEqual([]);
    expect(supplementIdeas([], []).ideas).toEqual([]);
    for (const r of IDEA_RULES) { expect(r.markers.length).toBeGreaterThan(0); expect(["low", "high"]).toContain(r.dir); }
  });
});

describe("questions for my doctor", () => {
  const g = guidanceFor(markers);
  it("one short question set per out-of-range result, in plain words, with a supplement question only where there is a supplement idea", () => {
    const q = doctorQuestions(g, markers);
    const ldl = q.find((x) => x.key === "ldl");
    expect(ldl.questions).toEqual(["My LDL cholesterol is high. What can I change in my food?", "Do I need a supplement for my LDL cholesterol?"]);
    const calcium = q.find((x) => x.key === "calcium").questions;
    expect(calcium[0]).toMatch(/What can I change in my food\?$/);
    for (const x of q) for (const t of x.questions) expect(/\b(you should|take \d)/i.test(t)).toBe(false);
  });
  it("a result without a food link asks what it means; a severe one asks what should happen next", () => {
    const mk = [m("platelets", "Platelet count", 125, 150, 410, "10^3/µL"), m("vitamin_d", "Vitamin D", 6, 30, 100, "ng/mL")];
    const q = doctorQuestions(guidanceFor(mk), mk);
    expect(q.find((x) => x.key === "platelets").questions[0]).toBe("My platelet count is low. What does this mean for me?");
    expect(q.find((x) => x.key === "vitamin_d")).toMatchObject({ level: "severe" });
    expect(q.find((x) => x.key === "vitamin_d").questions[0]).toBe("My vitamin D is well outside the usual range. What should happen next?");
    expect(q[0].level).toBe("severe"); // severe first
  });
  it("the plain text lists the out-of-range results with their range, then the questions; nothing personal; empty when all is in range", () => {
    const t = plainSummary(g, markers, "2026-11-07");
    expect(t).toMatch(/^Lab results to talk about \(report of 2026-11-07\):/);
    expect(t).toMatch(/- LDL cholesterol: 130 mg\/dL \(usual up to 100\), high/);
    expect(t).toMatch(/- Vitamin D: 22 ng\/mL \(usual 30 to 100\), low/);
    expect(t).toMatch(/Questions for my doctor:/);
    expect(t).not.toMatch(/@|\bname\b/i);
    const fine = [m("ldl", "LDL cholesterol", 90, null, 100)];
    expect(plainSummary(guidanceFor(fine), fine)).toBe("");
    expect(doctorQuestions(guidanceFor(fine), fine)).toEqual([]);
  });
});
