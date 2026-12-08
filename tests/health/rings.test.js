/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { microRings, ringSummary, ringOk, ABBR } from "../../src/utils/health/micros.js";
import { MORE_GROUPS, MORE_KEYS, metricInfo, weekSeries, supplementOn, rememberMetric, rememberedMetric, EPADHA_GOAL_MG } from "../../src/utils/health/weekMetrics.js";
import { microCoverage, extrasFor } from "../../src/data/extraNutrients.js";
import { effectiveTargets, microTargets } from "../../src/utils/health/targets.js";
import { cleanExtras, scaleValue, MICRO_KEYS, ALL_EXTRA_KEYS } from "../../src/utils/nutrientExtras.js";
import { suggestFor } from "../../src/utils/health/suggestions.js";
import { tileCard } from "../../src/utils/health/tiles.js";
import { cleanSupplement } from "../../src/utils/health/supplements.js";

// Made-up entries and results.
const e = (dish, nutrition = {}, date = "2026-12-07") => ({ id: dish, dish, date, nutrition: { calories: 100, ...nutrition } });
const low = (key, name, v, lo, hi) => ({ key, name, value: v, low: lo, high: hi, unit: "ng/mL", flag: "low" });
const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");

describe("the vitamin and mineral rings", () => {
  const markers = [low("vitamin_d", "Vitamin D", 12, 30, 100)];
  it("nine rings: the report-raised one first with its reason, the rest in the standard order, sodium as the limit", () => {
    const rings = microRings({ entries: [], sex: "female", markers });
    expect(rings).toHaveLength(9);
    expect(rings[0]).toMatchObject({ id: "vitaminD", raised: true, abbr: "D", target: 18.8 });
    expect(rings[0].reason).toMatch(/^Your vitamin D is low, so we raised this goal/);
    expect(rings.slice(1).map((r) => r.id)).toEqual(["iron", "calcium", "vitaminB12", "vitaminC", "potassium", "sodium", "magnesium", "zinc"]);
    expect(rings.find((r) => r.id === "sodium")).toMatchObject({ kind: "limit", target: 2000 });
    expect(rings.filter((r) => r.kind === "goal")).toHaveLength(8);
    expect(Object.keys(ABBR)).toHaveLength(9);
  });
  it("the ring's target is the same one Goals shows (microTargets), raised for a low result", () => {
    const rings = microRings({ entries: [], sex: "female", markers });
    const t = microTargets({ sex: "female" }, markers);
    for (const r of rings) expect(r.target).toBe(t.find((m) => m.key === r.id).target);
    expect(effectiveTargets({ intake: { calories: 2000, fiber: 30 }, sex: "female", markers }).fiber).toBe(30);
  });
  it("foods logged without estimates: empty rings ('not estimated'), not zeros; some estimated: the sum and 'partly'", () => {
    const none = microRings({ entries: [e("a"), e("b")], markers: [] });
    expect(none.every((r) => r.state === "none")).toBe(true);
    const some = microRings({ entries: [e("a", { calcium: 300, sodium: 900 }), e("b")], markers: [] });
    expect(some.find((r) => r.id === "calcium")).toMatchObject({ value: 300, state: "partial", pct: 30, level: "under" });
    expect(some.find((r) => r.id === "iron").state).toBe("none");
  });
  it("sodium is a limit ring: green under 80%, amber near, red over", () => {
    const at = (mg) => microRings({ entries: [e("a", { sodium: mg })], markers: [] }).find((r) => r.id === "sodium");
    expect(at(1000).level).toBe("ok");
    expect(at(1700).level).toBe("near");
    expect(at(2000).level).toBe("near");
    expect(at(2100).level).toBe("over");
    expect(ringOk(at(1000))).toBe(true);
    expect(ringOk(at(2100))).toBe(false);
  });
  it("a goal ring is 'reached' at 100%; unknown rings are neither", () => {
    const rings = microRings({ entries: [e("a", { vitaminC: 120, iron: 3 })], markers: [] });
    expect(ringOk(rings.find((r) => r.id === "vitaminC"))).toBe(true); // 120 of 75 (default sex male: 90)
    expect(ringOk(rings.find((r) => r.id === "iron"))).toBe(false);
    expect(ringOk(rings.find((r) => r.id === "zinc"))).toBe(false);
  });
  it("the summary line: log food to start, not estimated yet, or a count", () => {
    expect(ringSummary(microRings({ entries: [], markers: [] }), 0)).toBe("Log food to start");
    expect(ringSummary(microRings({ entries: [e("a")], markers: [] }), 1)).toBe("Not estimated yet");
    expect(ringSummary(microRings({ entries: [e("a", { vitaminC: 200, sodium: 500, iron: 1 })], markers: [] }), 1)).toBe("2 on track · 1 low");
  });
  it("tapping a ring opens the same sheet as the tiles, with foods that help and supplements kept apart; the card is collapsed by default", () => {
    const src = read("src/components/health/HealthTiles.jsx");
    expect(src).toMatch(/<VitaminsCard/);
    expect(src).toMatch(/\[\.\.\.tiles, \.\.\.rings\]\.find/);
    expect(src).toMatch(/useState\(readOpen\)/);
    expect(src).toMatch(/localStorage\.getItem\(OPEN_KEY\) === "1"/); // closed unless the person opened it on this device
    expect(read("src/pages/NutritionTracker.jsx").indexOf("<HealthTiles")).toBeLessThan(read("src/pages/NutritionTracker.jsx").indexOf("<MealsCard"));
  });
  it("a ring's foods are sorted by that nutrient, with its amount shown", () => {
    const iron = suggestFor(tileCard(microRings({ entries: [], markers: [] }).find((r) => r.id === "iron")), { limit: 99 });
    expect(iron.length).toBeGreaterThan(0);
    const known = iron.filter((x) => x.extras.iron !== undefined);
    expect(known.map((x) => x.extras.iron)).toEqual([...known.map((x) => x.extras.iron)].sort((a, b) => b - a));
    expect(known[0].nutrients[0]).toMatch(/mg iron$/);
  });
});

describe("the lookup keeps the vitamin and mineral estimates sane", () => {
  it("cleans them: a number stays, anything else is unknown; potassium, sodium and calcium are whole mg", () => {
    expect(MICRO_KEYS).toHaveLength(8);
    expect(cleanExtras({ iron: "2.46", calcium: 301.7, potassium: 410.2, sodium: -5, zinc: "n/a", vitaminB12: 0.46 })).toEqual({ iron: 2.5, calcium: 302, potassium: 410, vitaminB12: 0.5 });
    expect(scaleValue("potassium", 100, 1.5)).toBe(150);
    expect(scaleValue("zinc", 1, 0.5)).toBe(0.5);
    expect(scaleValue("iron", null, 2)).toBeNull();
    expect(ALL_EXTRA_KEYS).toHaveLength(5 + 8);
  });
  it("the server asks for them, and Estimate now fills them", () => {
    const g = read("netlify/functions/gemini.mjs");
    for (const k of MICRO_KEYS) expect(g).toContain(`"${k}"`);
    expect(read("src/utils/health/estimateNow.js")).toMatch(/ALL_EXTRA_KEYS as EXTRA_KEYS/);
  });
});

describe("reference vitamin and mineral data for our foods", () => {
  it("says how many foods have it; every other food is unknown, not zero", () => {
    const c = microCoverage();
    expect(c.foods).toBe(20);
    expect(c.per.potassium).toBeGreaterThan(15);
    expect(extrasFor("rice")).toEqual({});
    expect(extrasFor("guava").vitaminC).toBe(228);
    expect(extrasFor("salmon")).toMatchObject({ epaDha: 2100, vitaminB12: 3.2 });
  });
});

describe("the weekly chart's More menu", () => {
  const dates = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"];
  it("lists the other nutrients under three headings, each once", () => {
    expect(MORE_GROUPS.map((g) => g.label)).toEqual(["Fats and sugar", "Vitamins", "Minerals"]);
    expect(MORE_KEYS).toEqual(["sugar", "saturatedFat", "omega3", "epaDha", "vitaminD", "vitaminB12", "vitaminC", "iron", "calcium", "potassium", "sodium", "magnesium", "zinc"]);
    expect(new Set(MORE_KEYS).size).toBe(MORE_KEYS.length);
  });
  it("the goal or limit line is the same target as Goals and the tiles; sugar, saturated fat and sodium are limits", () => {
    const ctx = { calories: 2000, sex: "female", markers: [{ key: "ldl", name: "LDL cholesterol", value: 160, low: null, high: 100, unit: "mg/dL", flag: "high" }, low("vitamin_d", "Vitamin D", 12, 30, 100)] };
    const g = effectiveTargets({ intake: { calories: 2000, fiber: 30 }, sex: "female", markers: ctx.markers });
    expect(metricInfo("sugar", ctx)).toMatchObject({ kind: "limit", target: g.sugar, unit: "g" });
    expect(metricInfo("saturatedFat", ctx)).toMatchObject({ kind: "limit", target: g.saturatedFat }); // lowered with high LDL
    expect(metricInfo("omega3", ctx)).toMatchObject({ kind: "goal", target: g.omega3 });
    expect(metricInfo("sodium", ctx)).toMatchObject({ kind: "limit", target: 2000, unit: "mg" });
    expect(metricInfo("vitaminD", ctx).target).toBe(18.8); // raised for a low result
    expect(metricInfo("epaDha", ctx)).toMatchObject({ kind: "goal", target: EPADHA_GOAL_MG, unit: "mg" });
  });
  it("a day with foods but no estimate is unknown (null), a day with no foods is unknown too, never 0", () => {
    const history = [e("a", {}, "2026-12-02"), e("b", { iron: 3 }, "2026-12-03"), e("c", { iron: 2 }, "2026-12-03"), e("d", {}, "2026-12-03")];
    const w = weekSeries("iron", { history, dates, calories: 2000 });
    expect(w.days.map((d) => d.value)).toEqual([null, null, 5, null, null, null, null]);
    expect(w.days[2].partial).toBe(true);
    expect(w.avg).toBe(5);
    expect(w.missingDays).toBe(1); // 12-02 has a food without an estimate; the empty days are just empty
  });
  it("a known zero is a zero, and the average ignores unknown days", () => {
    const history = [e("a", { sodium: 0 }, "2026-12-01"), e("b", { sodium: 1000 }, "2026-12-02"), e("c", {}, "2026-12-03")];
    const w = weekSeries("sodium", { history, dates, calories: 2000 });
    expect(w.days.slice(0, 3).map((d) => d.value)).toEqual([0, 1000, null]);
    expect(w.avg).toBe(500);
  });
  it("supplements taken that day are a separate segment in the chart's unit (IU to µg), not added to food", () => {
    const vitD = cleanSupplement({ name: "D", nutrient: "vitaminD", dose: { amount: 60000, unit: "IU" }, schedule: { type: "weekly", days: [1] }, taken: { "2026-12-07": true } });
    const fish = cleanSupplement({ name: "Fish oil", nutrient: "omega3", dose: { amount: 500, unit: "mg" }, schedule: { type: "daily" }, taken: { "2026-12-07": true, "2026-12-06": true } });
    expect(supplementOn([vitD], "vitaminD", "2026-12-07", "µg")).toBe(214.29); // a weekly dose is shared over the 7 days it covers: 1,500 µg / 7
    expect(supplementOn([vitD], "vitaminD", "2026-12-13", "µg")).toBe(214.29); // still inside the week
    expect(supplementOn([vitD], "vitaminD", "2026-12-14", "µg")).toBe(0); // the 8th day is not covered
    expect(supplementOn([vitD], "vitaminD", "2026-12-06", "µg")).toBe(0);
    expect(supplementOn([fish], "epaDha", "2026-12-06", "mg")).toBe(500);
    expect(supplementOn([fish], "omega3", "2026-12-06", "g")).toBe(0); // capsules are EPA + DHA: not counted as plant omega-3
    const w = weekSeries("vitaminD", { history: [e("egg", { vitaminD: 1.1 }, "2026-12-07")], dates, supplements: [vitD], calories: 2000 });
    expect(w.days[6]).toMatchObject({ value: 1.1, supplement: 214.29 });
  });
  it("remembers the last choice for the session only, ignoring junk", () => {
    const store = (() => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; })();
    expect(rememberedMetric(store)).toBeNull();
    rememberMetric("iron", store);
    expect(rememberedMetric(store)).toBe("iron");
    store.setItem("nutricheck-week-metric", "junk");
    expect(rememberedMetric(store)).toBeNull();
    rememberMetric("protein", store);
    expect(rememberedMetric(store)).toBe("protein");
    expect(() => rememberMetric("iron", { setItem() { throw new Error("no"); } })).not.toThrow();
  });
  it("the five chips stay, a More menu is added, unknown days are drawn as empty bars with an Estimate now action", () => {
    const src = read("src/components/WeekChart.jsx");
    for (const l of ["Calories", "Protein", "Carbs", "Fat", "Fiber"]) expect(src).toContain(`"${l}"`);
    expect(src).toMatch(/aria-haspopup="menu"/);
    expect(src).toMatch(/border-dashed border-gray-300/); // unknown day
    expect(src).toMatch(/Estimate now/);
    expect(src).toMatch(/Light segment: supplements/);
    expect(src).toMatch(/limit \? "limit" : "goal"/);
  });
});
