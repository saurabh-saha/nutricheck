/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { tilesFor, tileCard } from "../../src/utils/health/tiles.js";
import { suggestFor } from "../../src/utils/health/suggestions.js";
import { COPY } from "../../src/utils/health/copy.js";
import { cleanSupplement, forTile, NUTRIENTS } from "../../src/utils/health/supplements.js";
import { dayExtra } from "../../src/utils/nutrientExtras.js";

const e = (dish, nutrition = {}) => ({ id: dish, dish, nutrition: { calories: 100, ...nutrition } });
const markers = [{ key: "ldl", name: "LDL cholesterol", value: 160, low: null, high: 100, unit: "mg/dL", flag: "high" }];
const omega = (entries) => tilesFor({ entries, calories: 2000, sex: "female", markers }).find((t) => t.id === "omega3");

describe("omega-3 has two kinds", () => {
  it("the tile counts plant omega-3 (ALA) in grams against its goal, and fish omega-3 (EPA + DHA) on its own in mg", () => {
    const t = omega([e("5 piece of walnuts", { omega3: 2.1 }), e("1 piece of salmon", { epaDha: 2100 }), e("old entry")]);
    expect(t).toMatchObject({ value: 2.1, unit: "g", target: 1.1, state: "partial" });
    expect(t.epa).toMatchObject({ value: 2100, known: 1, missing: 2 });
  });
  it("old entries with neither are unknown, not zero; nothing logged is a real zero", () => {
    expect(omega([e("old")]).epa).toMatchObject({ value: 0, known: 0, state: "none" });
    expect(omega([]).epa).toMatchObject({ value: 0, state: "full" });
    expect(dayExtra([e("x", { epaDha: 0 })], "epaDha").state).toBe("full"); // a true zero counts
  });
  it("the two tabs ask for different foods and sort by different nutrients", () => {
    const t = omega([]);
    expect(tileCard(t)).toMatchObject({ focus: ["ala"], by: "omega3" });
    expect(tileCard(t, "fish")).toMatchObject({ focus: ["fishOmega3"], by: "epaDha" });
  });
  it("the plant tab lists plant foods (flaxseed, chia, mustard oil, walnuts) with their ALA amount; fish foods are not in it", () => {
    const list = suggestFor(tileCard(omega([])), { limit: 99 });
    const slugs = list.map((x) => x.slug);
    expect(slugs).toEqual(expect.arrayContaining(["flaxseed", "chia-seeds", "mustard-oil", "walnuts"]));
    expect(slugs).not.toContain("salmon");
    expect(list[0].extras.omega3).toBeGreaterThan(list[list.length - 1].extras.omega3 - 0.01); // most ALA first
    const flax = list.find((x) => x.slug === "flaxseed");
    expect(flax.nutrients[0]).toMatch(/g omega-3$/);
    expect(flax.fix.nutrition.omega3).toBeGreaterThan(2);
  });
  it("the fish tab lists the fish our table has, with EPA + DHA in mg where we know it, and says nothing for the rest", () => {
    const list = suggestFor(tileCard(omega([]), "fish"), { limit: 99 });
    expect(list[0].slug).toBe("salmon");
    expect(list[0].nutrients[0]).toBe("3150 mg EPA+DHA"); // per serving (150 g): 2100 mg per 100 g
    expect(list[0].extras.epaDha).toBe(3150);
    const unknown = list.filter((x) => x.extras.epaDha === undefined);
    expect(unknown.length).toBeGreaterThan(0); // for example fish curry: no figure, so it is last and not shown as 0
    expect(list.slice(-unknown.length).every((x) => x.extras.epaDha === undefined)).toBe(true);
  });
  it("capsules are EPA + DHA in mg from the label, kept apart from food", () => {
    expect(NUTRIENTS.omega3.label).toMatch(/EPA\+DHA/);
    const cap = cleanSupplement({ name: "Fish oil", nutrient: "omega3", dose: { amount: 500, unit: "mg" }, schedule: { type: "custom", days: [1, 4] } });
    expect(forTile([cap], "omega3")).toEqual([cap]);
    expect(omega([e("1 piece of salmon", { epaDha: 2100 })]).epa.value).toBe(2100); // the capsule is not added to the food figure
  });
  it("the words come from the copy file, in plain language, and the sheet has the two tabs", () => {
    expect(COPY.omega3Tabs.ala).toBe("Plants (ALA)");
    expect(COPY.omega3Tabs.fish).toBe("Fish (EPA + DHA)");
    expect(COPY.omega3Tabs.fishGuide).toMatch(/250 to 500 mg/);
    expect(COPY.omega3Tabs.fishGuide).toMatch(/not a prescription/);
    const src = readFileSync(`${process.cwd()}/src/components/health/HealthTiles.jsx`, "utf8");
    expect(src).toMatch(/role="tablist"/);
    expect(src).toMatch(/What is this\?/);
    expect(src).toMatch(/Fish omega-3: \{Math\.round\(t\.epa\.value\)\} mg/);
  });
});
