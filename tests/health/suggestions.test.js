/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { suggestFor, goEasyFor, topAcross, PER_FOCUS } from "../../src/utils/health/suggestions.js";
import { guidanceFor } from "../../src/utils/health/rules.js";
import { FOODS } from "../../src/data/calorieFoods.js";
import { tagsOfFood } from "../../src/utils/health/foodTags.js";
import { UNITS } from "../../src/utils/units.js";

// Made-up results; the foods are the real ones in calorieFoods.js.
const mk = (key, name, value, low, high, unit) => ({ key, name, value, low, high, unit });
const card = (markers, title) => guidanceFor(markers).cards.find((c) => c.title === title);
const fibre = card([mk("ldl", "LDL cholesterol", 160, null, 100, "mg/dL")], "More fibre, less saturated fat");
const iron = card([mk("ferritin", "Ferritin", 10, 30, 400, "ng/mL")], "Iron-rich foods");
const purine = card([mk("uric_acid", "Uric acid", 8, null, 7, "mg/dL")], "Easier on purines");
const glyc = card([mk("hba1c", "HbA1c", 6.5, null, 5.7, "%")], "Lower glycaemic load");
const read = (p) => readFileSync(`${process.cwd()}/${p}`, "utf8");

describe("suggestions are ranked for the focus", () => {
  it("fibre focus: only foods carrying its tags, none carrying 'go easy' tags, best first", () => {
    const s = suggestFor(fibre);
    expect(s).toHaveLength(PER_FOCUS);
    for (const x of s) {
      const tags = tagsOfFood(FOODS.find((f) => f.slug === x.slug));
      expect(tags.some((t) => fibre.focus.includes(t))).toBe(true);
      expect(tags.some((t) => fibre.easeOff.includes(t))).toBe(false);
    }
    const fiberOf = (slug) => parseFloat(suggestFor(fibre, { limit: 99 }).find((y) => y.slug === slug).nutrients[0]);
    expect(fiberOf(s[0].slug)).toBeGreaterThanOrEqual(fiberOf(s[PER_FOCUS - 1].slug) - 1); // earlier picks are no lower in fibre
    expect(s.map((x) => x.slug)).not.toContain("ghee");
  });
  it("iron focus gives iron foods; glycaemic focus gives slow-release foods and no sugar or white rice", () => {
    expect(suggestFor(iron, { limit: 99 }).every((x) => x.tags.includes("iron") || x.tags.includes("vitC"))).toBe(true);
    const g = suggestFor(glyc, { limit: 99 }).map((x) => x.slug);
    expect(g.length).toBeGreaterThan(3);
    for (const bad of ["sugar", "jalebi", "rice", "naan"]) expect(g).not.toContain(bad);
  });
  it("purine focus: dairy swaps, never mutton or prawns", () => {
    const p = suggestFor(purine, { limit: 99 }).map((x) => x.slug);
    expect(p).toContain("curd");
    expect(p).not.toContain("mutton-curry");
    expect(goEasyFor(purine).map((x) => x.slug)).toEqual(expect.arrayContaining(["mutton-curry"]));
  });
  it("every suggestion has what the row shows: name, portion, calories, 1-2 nutrients and a why", () => {
    for (const x of suggestFor(fibre)) {
      expect(x.name).toBeTruthy();
      expect(x.portion).toBeTruthy();
      expect(x.calories).toBeGreaterThan(0);
      expect(x.nutrients.length).toBeGreaterThanOrEqual(1);
      expect(x.nutrients.length).toBeLessThanOrEqual(2);
      expect(x.why).toBeTruthy();
    }
  });
  it("a card with no matching foods gives an empty list, and no 'go easy' tags gives no go-easy list", () => {
    expect(suggestFor({ focus: ["nope"], easeOff: [] })).toEqual([]);
    expect(goEasyFor(iron)).toEqual([]);
  });
});

describe("the add flow takes the suggested-fix shape", () => {
  it("each suggestion's fix has name, quantity, a unit the add sheet knows, and nutrition for that serving", () => {
    const units = new Set([...UNITS.map((u) => u.key), "g", "ml"]);
    for (const c of [fibre, iron, purine, glyc]) for (const x of suggestFor(c)) {
      expect(x.fix.name).toBeTruthy();
      expect(x.fix.quantity).toBeGreaterThan(0);
      expect(units.has(x.fix.unit)).toBe(true);
      expect(x.fix.nutrition.calories).toBe(x.calories);
      expect(Object.keys(x.fix.nutrition)).toEqual(expect.arrayContaining(["calories", "protein", "carbs", "fat", "fiber"]));
    }
  });
  it("Nutrition opens its add sheet pre-filled through the same addFix, today and the chosen meal", () => {
    const src = read("src/pages/NutritionTracker.jsx");
    expect(src).toMatch(/const addFix = \(f\) => \{\s*setSelectedDate\(getTodayDate\(\)\)\s*openAdd\(f\.meal/);
    expect(src).toMatch(/addFix\(pending\)/); // arrival from the Health page
    expect(src).toMatch(/<ForYouCard health=\{health\} onAddFix=\{addFix\}/);
    expect(read("src/components/health/Suggestions.jsx")).toMatch(/mealForHour\(new Date\(\)\.getHours\(\)\)/);
  });
});

describe("existing suggestions are kept, and the health ones join them", () => {
  const nut = read("src/pages/NutritionTracker.jsx");
  const misses = read("src/components/MissesCard.jsx");
  it("the Nutrition page still renders the needs-attention card with its easy fixes, and the meals", () => {
    expect(nut).toMatch(/<MissesCard history=\{history\} loaded=\{loaded\} intake=\{intake\} onAddFix=\{addFix\}/);
    expect(nut).toMatch(/<MealsCard /);
    expect(misses).toMatch(/Needs attention/);
    expect(misses).toMatch(/Easy fixes/);
    expect(misses).toMatch(/getMissFixes/);
  });
  it("lab-report foods are shown in that same card, labelled, using the same add flow", () => {
    expect(nut).toMatch(/healthFixes=\{healthFixes\}/);
    expect(misses).toMatch(/For your lab report/);
    expect(misses).toMatch(/onAddFix\(f\.addable\)/);
  });
  it("topAcross takes the best of each focus, no food twice", () => {
    const g = guidanceFor([mk("ldl", "LDL cholesterol", 160, null, 100, "mg/dL"), mk("ferritin", "Ferritin", 10, 30, 400, "ng/mL")]);
    const top = topAcross(g.cards, { limit: 3 });
    expect(top).toHaveLength(3);
    expect(new Set(top.map((t) => t.slug)).size).toBe(3);
    expect(new Set(top.map((t) => t.focus)).size).toBe(2); // from both focuses
    expect(topAcross([], { limit: 3 })).toEqual([]);
  });
});
