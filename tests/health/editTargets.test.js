/* global process */
import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { cleanNutrients, setTargetOverrides, NUTRIENT_LIMITS } from "../../src/utils/health/targetOverrides.js";
import { extraTargets } from "../../src/utils/nutrientExtras.js";
import { microTargets, effectiveTargets } from "../../src/utils/health/targets.js";
import { tilesFor } from "../../src/utils/health/tiles.js";
import { microRings } from "../../src/utils/health/micros.js";
import { metricInfo } from "../../src/utils/health/weekMetrics.js";
import { toIntake } from "../../src/utils/goals.js";
import { COPY, allCopy } from "../../src/utils/health/copy.js";

const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
const m = (key, name, value, low, high, unit) => ({ key, name, value, low, high, unit, flag: value > (high ?? Infinity) ? "high" : value < (low ?? -Infinity) ? "low" : "normal" });
const markers = [m("ldl", "LDL cholesterol", 160, null, 100, "mg/dL"), m("vitamin_d", "Vitamin D", 12, 30, 100, "ng/mL")];
afterEach(() => setTargetOverrides({}));

describe("editable nutrient targets", () => {
  it("cleanNutrients keeps only known, finite numbers inside their limits; old data without it gives nothing", () => {
    expect(cleanNutrients(undefined)).toEqual({});
    expect(cleanNutrients({ saturatedFat: 0, sodium: 99999, omega3: 2.04, bogus: 5, sugar: "x", zinc: NaN })).toEqual({ saturatedFat: NUTRIENT_LIMITS.saturatedFat.min, sodium: NUTRIENT_LIMITS.sodium.max, omega3: 2.04 });
    for (const [k, l] of Object.entries(NUTRIENT_LIMITS)) { expect(l.min, k).toBeGreaterThan(0); expect(l.max, k).toBeGreaterThan(l.min); }
  });
  it("an edit replaces the suggested number and keeps the suggested one for 'Reset to suggested'", () => {
    const base = extraTargets({ calories: 2000, sex: "female", markers });
    expect(base.saturatedFat.edited).toBe(false);
    const edited = extraTargets({ calories: 2000, sex: "female", markers, overrides: { saturatedFat: 20, omega3: 2 } });
    expect(edited.saturatedFat).toMatchObject({ amount: 20, suggested: base.saturatedFat.amount, edited: true });
    expect(edited.omega3.amount).toBe(2);
    expect(edited.sugar.amount).toBe(base.sugar.amount);
    const micro = microTargets({ sex: "female" }, markers, { iron: 20 }).find((x) => x.key === "iron");
    expect(micro).toMatchObject({ target: 20, edited: true });
    expect(microTargets({ sex: "female" }, markers, { vitaminD: 18.8 }).find((x) => x.key === "vitaminD").edited).toBe(false); // the same as suggested is not an edit
  });
  it("saved edits flow to the Nutrition tiles, rings, chart and effective targets (one source)", () => {
    setTargetOverrides({ saturatedFat: 22, sugar: 30, vitaminD: 25, sodium: 1500, omega3: 2.5 });
    const tiles = tilesFor({ entries: [], calories: 2000, sex: "female", markers });
    expect(tiles.find((t) => t.id === "saturatedFat").target).toBe(22);
    expect(tiles.find((t) => t.id === "sugar").target).toBe(30);
    expect(tiles.find((t) => t.id === "omega3").target).toBe(2.5);
    expect(tiles.find((t) => t.id === "vitaminD").target).toBe(25);
    const rings = microRings({ entries: [], sex: "female", markers });
    expect(rings.find((r) => r.id === "sodium").target).toBe(1500);
    expect(rings.find((r) => r.id === "vitaminD").target).toBe(25);
    expect(metricInfo("saturatedFat", { calories: 2000, sex: "female", markers }).target).toBe(22);
    expect(metricInfo("zinc", { calories: 2000, sex: "female", markers }).target).toBe(8);
    expect(metricInfo("sodium", { calories: 2000, sex: "female", markers }).target).toBe(1500);
    const eff = effectiveTargets({ intake: { calories: 2000, fiber: 25 }, sex: "female", markers });
    expect(eff.saturatedFat).toBe(22);
    expect(eff.sugar).toBe(30);
    setTargetOverrides({});
    expect(tilesFor({ entries: [], calories: 2000, sex: "female", markers }).find((t) => t.id === "saturatedFat").target).not.toBe(22);
  });
  it("the saved intake carries the edits only when there are some (backward compatible)", () => {
    const t = { calories: 2000, protein: 100, fat: 60, carbs: 200, fiber: 30 };
    expect(toIntake(t)).not.toHaveProperty("nutrients");
    expect(toIntake(t, {})).not.toHaveProperty("nutrients");
    expect(toIntake(t, { sugar: 30, bogus: 1 }).nutrients).toEqual({ sugar: 30 });
  });
  it("the page and the provider are wired: edits save with the goals and reach the shared store", () => {
    const hook = read("src/hooks/useGoals.js");
    expect(hook).toMatch(/nutrientTargets: nutrients/);
    expect(hook).toMatch(/toIntake\(targets, nutrients\)/);
    expect(hook).toMatch(/tuneNutrient/);
    expect(hook).toMatch(/resetNutrient/);
    expect(read("src/context/ProfileContext.jsx")).toMatch(/setTargetOverrides\(recommendedIntake\?\.nutrients\)/);
    const ui = read("src/components/GoalParts.jsx");
    expect(ui).toMatch(/type="range"/);
    expect(ui).toMatch(/COPY\.targets\.reset/);
    expect(ui).toMatch(/aria-label=\{`\$\{COPY\.targets\.info\}/);
  });
  it("rows show no long paragraph: the explanation sits behind the (i) and the shared note is one line", () => {
    const ui = read("src/components/GoalParts.jsx");
    expect(ui).toMatch(/<InfoSheet/);
    expect(COPY.targets.sharedNote.split(/\s+/).length).toBeLessThan(22);
    expect(allCopy().some((t) => t === COPY.targets.lowered)).toBe(true);
  });
  it("every Goals row is the one GoalRow, and the two extra sections start collapsed with a count and an edited dot", () => {
    const page = read("src/pages/ProfileNutrition.jsx");
    const parts = read("src/components/GoalParts.jsx");
    const nt = read("src/components/health/NutrientTargets.jsx");
    expect(page).not.toMatch(/<TargetSlider|roundBtn|Lower meditation goal/); // no second row look (the stepper is gone)
    expect((page.match(/<GoalRow/g) || []).length).toBeGreaterThanOrEqual(7); // calories, protein, fat, carbs, fibre, water, minutes
    expect(nt).not.toMatch(/<input|rounded-2xl bg-white/); // no own row styling
    expect((nt.match(/<GoalRow/g) || []).length).toBe(1); // one row, used for all twelve nutrients
    expect(parts).toMatch(/export const TargetSlider = GoalRow/);
    expect(parts).toMatch(/const \[open, setOpen\] = useState\(false\);\s*\n\s*return \(\s*\n\s*<section id=\{id\}/); // collapsed on every visit, nothing remembered
    expect(parts).not.toMatch(/localStorage|sessionStorage/);
    expect(parts).toMatch(/\{title\} · \{count\} items/);
    expect(parts).toMatch(/aria-label="edited"/);
    expect(nt).toMatch(/count=\{EXTRA_ROWS\.length\}/);
    expect(nt).toMatch(/count=\{micros\.length\}/);
    expect(nt).toMatch(/edited=\{EXTRA_ROWS\.some/);
    expect(nt).toMatch(/edited=\{micros\.some/);
    // Daily targets stays open; Hydration and Mind come right after the two collapsed cards
    expect(page.indexOf("<ExtraTargets")).toBeGreaterThan(page.indexOf('title="Daily targets"'));
    expect(page.indexOf("<MicroTargets")).toBeLessThan(page.indexOf('id="water"'));
    expect(page.indexOf('id="water"')).toBeLessThan(page.indexOf('id="mind"'));
  });
});
