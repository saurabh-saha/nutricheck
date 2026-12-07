/* global process */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { cleanGrams, cleanExtras, scaleValue, extraOf, dayExtra, dayExtras, sumExtras, extraTargets, limitState, goalState, tagsFromExtras, EXTRA_KEYS, ALL_EXTRA_KEYS, MICRO_KEYS, SATFAT_PCT_LOWERED } from "../../src/utils/nutrientExtras.js";
import { nutritionFor } from "../../src/utils/units.js";
import { breakdownTotal } from "../../src/utils/multiFood.js";
import { rescale } from "../../src/utils/entryScale.js";
import { tagsOfEntry } from "../../src/utils/health/foodTags.js";
import { suggestFor, sortSuggestions } from "../../src/utils/health/suggestions.js";
import { guidanceFor } from "../../src/utils/health/rules.js";
import { extrasFor, coverage, SLUGS } from "../../src/data/extraNutrients.js";
import { FOODS } from "../../src/data/calorieFoods.js";
import { PLANT_OMEGA3_FOODS } from "../../src/data/plantOmega3.js";

// Made-up entries. An old entry has no extras at all: those are UNKNOWN, never 0.
const entry = (dish, nutrition) => ({ id: dish, dish, nutrition: { calories: 100, protein: 5, carbs: 10, fat: 3, fiber: 1, ...nutrition } });
const old = entry("1 bowl of dal", {});
const full = entry("2 piece of roti", { sugar: 1, saturatedFat: 0.8, omega3: 0.1 });
const mk = (key, name, value, low, high) => ({ key, name, value, low, high, unit: "mg/dL" });

describe("cleaning what the lookup returns", () => {
  it("keeps good numbers to one decimal and drops anything else (unknown, not 0)", () => {
    expect(cleanGrams(3.14159)).toBe(3.1);
    expect(cleanGrams("2.5 g")).toBe(2.5);
    for (const bad of [null, undefined, "", "n/a", -1, 9999, NaN, {}]) expect(cleanGrams(bad)).toBeNull();
    expect(cleanGrams(0)).toBe(0); // a real zero is a zero
  });
  it("cleanExtras removes unusable extras and leaves everything else alone", () => {
    expect(cleanExtras({ calories: 120, protein: 4, sugar: "x", saturatedFat: 2.46, omega3: null })).toEqual({ calories: 120, protein: 4, saturatedFat: 2.5 });
    expect(cleanExtras(null)).toBeNull();
  });
  it("scaling keeps one decimal for the extras, whole numbers for the rest, and unknown stays unknown", () => {
    expect(scaleValue("omega3", 0.4, 0.5)).toBe(0.2);
    expect(scaleValue("calories", 101, 0.5)).toBe(51);
    expect(scaleValue("sugar", undefined, 2)).toBeUndefined();
    const item = { per100g: { calories: 200, protein: 10, omega3: 0.6, sugar: null }, unitGrams: { bowl: 150 } };
    const n = nutritionFor(item, 1, "bowl");
    expect(n.calories).toBe(300);
    expect(n.omega3).toBe(0.9);
    expect(n.sugar).toBeNull();
  });
  it("a rescaled old entry stays valid and gains no extras", () => {
    const r = rescale({ nutrition: old.nutrition, dish: old.dish }, { quantity: 1, unit: "bowl", ok: true }, 2, "bowl");
    expect(r.calories).toBe(200);
    expect(extraOf({ nutrition: r }, "sugar")).toBeNull();
  });
  it("a multi-food meal only gets an extra when EVERY food has it", () => {
    const rows = [{ item: { nutrition: full.nutrition, baseQuantity: 1, baseUnit: "bowl" }, quantity: 1, unit: "bowl" }, { item: { nutrition: { ...full.nutrition, sugar: 4 }, baseQuantity: 1, baseUnit: "bowl" }, quantity: 1, unit: "bowl" }];
    expect(breakdownTotal(rows).sugar).toBe(5);
    const withOld = [...rows, { item: { nutrition: old.nutrition, baseQuantity: 1, baseUnit: "bowl" }, quantity: 1, unit: "bowl" }];
    const total = breakdownTotal(withOld);
    expect(total.sugar).toBeUndefined();
    expect(total.calories).toBe(300);
    expect(sumExtras([])).toEqual({});
  });
});

describe("daily sums with unknowns", () => {
  it("foods logged but none estimated: 'none' with how many are missing; nothing logged is a real zero", () => {
    expect(dayExtra([old, old], "sugar")).toEqual({ key: "sugar", value: 0, known: 0, total: 2, missing: 2, state: "none" });
    expect(dayExtra([], "omega3")).toEqual({ key: "omega3", value: 0, known: 0, total: 0, missing: 0, state: "full" });
  });
  it("some known: 'partial' and the sum counts only the known ones", () => {
    const d = dayExtra([old, full, entry("x", { sugar: 4.5 })], "sugar");
    expect(d).toMatchObject({ value: 5.5, known: 2, total: 3, state: "partial" });
  });
  it("all known: 'full'; a real zero counts as known", () => {
    expect(dayExtra([full, entry("y", { sugar: 0 })], "sugar").state).toBe("full");
    expect(Object.keys(dayExtras([full]))).toEqual(ALL_EXTRA_KEYS);
    expect(MICRO_KEYS).toEqual(["iron", "calcium", "vitaminB12", "vitaminC", "potassium", "sodium", "magnesium", "zinc"]);
    expect(EXTRA_KEYS).toContain("vitaminD");
  });
});

describe("limits, goals and the lowered saturated-fat limit", () => {
  it("sugar and saturated fat limits come from calories, omega-3 from sex", () => {
    const t = extraTargets({ calories: 2000, sex: "female" });
    expect(t.sugar.amount).toBe(50);
    expect(t.saturatedFat.amount).toBe(22);
    expect(t.omega3.amount).toBe(1.1);
    expect(extraTargets({ calories: 2000, sex: "male" }).omega3.amount).toBe(1.6);
    expect(extraTargets({}).omega3.amount).toBe(1.6); // unknown sex: the neutral default
    expect(t.omega3.reason).toMatch(/ALA/);
    expect(t.omega3.reason).toMatch(/1\.1 g a day/);
  });
  it("high LDL, non-HDL or total cholesterol lowers the saturated-fat limit to 7%, with the reason", () => {
    const g = guidanceFor([mk("ldl", "LDL cholesterol", 160, null, 100)]);
    const t = extraTargets({ calories: 2000, markers: [g.notices[0].marker], nameOf: () => "LDL cholesterol" });
    expect(SATFAT_PCT_LOWERED).toBe(0.07);
    expect(t.saturatedFat.amount).toBe(16);
    expect(t.saturatedFat.reason).toMatch(/^Your LDL cholesterol is high, so we lowered your limit/);
    for (const key of ["non_hdl", "total_cholesterol"]) expect(extraTargets({ calories: 2000, markers: [{ ...mk(key, "x", 300, null, 100), flag: "high" }] }).saturatedFat.amount).toBe(16);
    expect(extraTargets({ calories: 2000, markers: [{ ...mk("ldl", "LDL", 80, null, 100), flag: "normal" }] }).saturatedFat.amount).toBe(22);
  });
  it("limit states: ok, near (amber) at 80%, over (red) past it; goal states", () => {
    expect(limitState(10, 50).level).toBe("ok");
    expect(limitState(40, 50).level).toBe("near");
    expect(limitState(50, 50).level).toBe("near");
    expect(limitState(51, 50).level).toBe("over");
    expect(limitState(80, 50).pct).toBe(100);
    expect(limitState(5, 0)).toEqual({ pct: 0, level: "ok" });
    expect(goalState(0.5, 1.1)).toMatchObject({ pct: 45, level: "under" });
    expect(goalState(1.2, 1.1).level).toBe("met");
  });
});

describe("food flags follow the entry's own numbers", () => {
  it("a ghee roti with a low saturated fat figure is not flagged, and a plain name with a high one is", () => {
    expect(tagsOfEntry(entry("1 piece of roti with ghee", {}))).toContain("satFat"); // no numbers: by name
    expect(tagsOfEntry(entry("1 piece of roti with ghee", { saturatedFat: 1.2 }))).not.toContain("satFat");
    expect(tagsOfEntry(entry("1 bowl of dal", { saturatedFat: 7 }))).toContain("satFat");
    expect(tagsOfEntry(entry("1 bowl of dal", { sugar: 14 }))).toContain("addedSugar");
    expect(tagsFromExtras(old)).toEqual({ satFat: null, addedSugar: null, omega3: null });
  });
});

describe("our food table", () => {
  it("only has foods that exist, and says how many have each field", () => {
    const slugs = new Set([...FOODS.map((f) => f.slug), ...PLANT_OMEGA3_FOODS.map((f) => f.slug)]);
    for (const s of SLUGS) expect(slugs.has(s), s).toBe(true);
    const c = coverage();
    expect(c.sugar).toBeGreaterThan(15);
    expect(c.saturatedFat).toBeGreaterThan(5);
    expect(c.omega3).toBe(4); // walnuts and the three plant foods in plantOmega3.js
    expect(c.epaDha).toBe(2);
    expect(extrasFor("rice")).toEqual({}); // unknown, not zero
    expect(extrasFor("walnuts")).toMatchObject({ omega3: 9.1 });
  });
  it("suggestions carry the table's per-serving extras, unknown where we have none, and the sort puts unknown last", () => {
    const card = guidanceFor([mk("ldl", "LDL cholesterol", 160, null, 100)]).cards[0];
    const all = suggestFor(card, { limit: 99 });
    const walnuts = all.find((x) => x.slug === "walnuts");
    expect(walnuts.extras.omega3).toBeGreaterThan(0);
    expect(walnuts.fix.nutrition.omega3).toBe(walnuts.extras.omega3);
    const byOmega = sortSuggestions(all, "omega3");
    expect(byOmega[0].extras.omega3).toBeGreaterThan(0);
    const firstUnknown = byOmega.findIndex((x) => x.extras.omega3 === undefined);
    expect(byOmega.slice(firstUnknown).every((x) => x.extras.omega3 === undefined)).toBe(true);
    const bySat = sortSuggestions(all, "satFat").filter((x) => x.extras.saturatedFat !== undefined);
    expect(bySat.map((x) => x.extras.saturatedFat)).toEqual([...bySat.map((x) => x.extras.saturatedFat)].sort((a, b) => a - b));
    expect(sortSuggestions(all, "fit")).toBe(all);
  });
});

// A scripted fake lookup: the Netlify function with its guard and AI replaced.
const state = { answer: "[]", prompts: [] };
vi.mock("../../netlify/lib/guard.mjs", () => ({
  checkOrigin: () => true, verifyFirebaseUser: async () => "u1", consumeQuota: async () => null,
  readCache: async () => null, writeCache: async () => {}, catalogPut: async () => {},
}));
vi.mock("../../netlify/lib/ai.mjs", () => ({ hasAI: () => true, generate: async ({ parts, parse }) => { state.prompts.push(parts[0].text); return parse(state.answer); } }));
const { default: gemini } = await import("../../netlify/functions/gemini.mjs");
const lookup = (body) => gemini(new Request("https://x.test/.netlify/functions/gemini", { method: "POST", headers: { "Content-Type": "application/json", authorization: "Bearer t" }, body: JSON.stringify(body) }), {});

describe("the lookup (scripted fake model)", () => {
  beforeEach(() => { state.prompts = []; });
  it("asks for the three extras with one decimal and null when unsure, and the cache key is a new version", async () => {
    state.answer = JSON.stringify({ calories: 200, protein: 8, fat: 6, carbs: 30, vitamins: 0, minerals: 0, fiber: 3, sugar: 4.26, saturatedFat: "1.24", omega3: null });
    const res = await lookup({ kind: "nutrition", dish: "dal", quantity: "1", unit: "bowl" });
    expect(state.prompts[0]).toMatch(/"sugar"/);
    expect(state.prompts[0]).toMatch(/"saturatedFat"/);
    expect(state.prompts[0]).toMatch(/"omega3"/);
    expect(state.prompts[0]).toMatch(/ONE decimal place/);
    expect(state.prompts[0]).toMatch(/use null rather than 0/);
    const { result } = await res.json();
    expect(result).toMatchObject({ calories: 200, sugar: 4.3, saturatedFat: 1.2 });
    expect("omega3" in result).toBe(false); // null from the model is unknown, not 0
  });
  it("cleans the extras on suggestions and keeps old-style answers (no extras) valid", async () => {
    state.answer = JSON.stringify([
      { name: "Dal", image: "calorie.webp", nutrition: { calories: 150, protein: 8, fat: 5, carbs: 20, vitamins: 0, minerals: 0, fiber: 4, sugar: 2, saturatedFat: 9999 }, per100g: { calories: 100, protein: 5, fat: 3, carbs: 12, vitamins: 0, minerals: 0, fiber: 2, omega3: "0.3" }, unitGrams: { bowl: 150, piece: 50, plate: 300, cup: 200 }, defaultUnit: "bowl" },
      { name: "Plain", image: "calorie.webp", nutrition: { calories: 90, protein: 2, fat: 1, carbs: 15, vitamins: 0, minerals: 0, fiber: 1 }, per100g: { calories: 60, protein: 1, fat: 1, carbs: 10, vitamins: 0, minerals: 0, fiber: 1 }, unitGrams: { bowl: 150, piece: 50, plate: 300, cup: 200 }, defaultUnit: "bowl" },
    ]);
    const { result } = await (await lookup({ kind: "suggestions", dish: "dal", quantity: "1", unit: "bowl" })).json();
    expect(result[0].nutrition.sugar).toBe(2);
    expect("saturatedFat" in result[0].nutrition).toBe(false); // 9999 g is a misread
    expect(result[0].per100g.omega3).toBe(0.3);
    expect(result[1].nutrition).not.toHaveProperty("sugar"); // an answer without extras is still valid, and they are unknown
    expect(result[1].nutrition.calories).toBe(90);
  });
  it("the page source shows the extras as Nutrition tiles, History, the entry sheet and the Goals page", () => {
    const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
    expect(read("src/pages/NutritionTracker.jsx")).toMatch(/<HealthTiles/);
    expect(read("src/utils/health/tiles.js")).toMatch(/not estimated/);
    expect(read("src/utils/health/tiles.js")).toMatch(/Not tracked yet/);
    expect(read("src/pages/History.jsx")).toMatch(/EXTRA_KEYS/);
    expect(read("src/components/FoodDetailSheet.jsx")).toMatch(/EXTRA_KEYS/);
    expect(read("src/pages/ProfileNutrition.jsx")).toMatch(/ExtraTargets/);
    expect(read("src/components/health/NutrientTargets.jsx")).toMatch(/Limits and goals|COPY\.targets\.heading/);
  });
});
