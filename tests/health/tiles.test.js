/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { tilesFor, tileText, tileCard, microChoice, contributions, sourcesToday, TILE_TITLE } from "../../src/utils/health/tiles.js";

// Made-up entries and results.
const e = (dish, nutrition) => ({ dish, nutrition: { calories: 100, ...nutrition } });
const m = (key, name, value, low, high, flag) => ({ key, name, value, low, high, unit: "u", flag });
const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");

describe("which tiles", () => {
  it("sugar, saturated fat and omega-3 always, and vitamin D as the fourth when the report shows it low", () => {
    const tiles = tilesFor({ entries: [], calories: 2000, sex: "female", markers: [m("vitamin_d", "Vitamin D", 12, 30, 100, "low")] });
    expect(tiles.map((t) => t.id)).toEqual(["sugar", "saturatedFat", "omega3", "vitaminD"]);
    expect(tiles.map((t) => t.kind)).toEqual(["limit", "limit", "goal", "goal"]);
    const d = tiles[3];
    expect(d).toMatchObject({ extraKey: "vitaminD", unit: "µg", state: "full", value: 0, target: 18.8 }); // nothing logged: a real zero, and food vitamin D is estimated like the rest
    expect(d.reason).toMatch(/^Your vitamin D is low, so we raised this goal\./);
  });
  it("otherwise the fourth is the biggest food-related low finding, in a fixed order", () => {
    expect(microChoice([m("ferritin", "Ferritin", 10, 30, 400, "low")]).microKey).toBe("iron");
    expect(microChoice([m("ferritin", "Ferritin", 10, 30, 400, "low"), m("vitamin_b12", "Vitamin B12", 100, 200, 900, "low")]).microKey).toBe("vitaminB12");
    expect(microChoice([m("vitamin_d", "Vitamin D", 10, 30, 100, "low"), m("vitamin_b12", "Vitamin B12", 100, 200, 900, "low")]).microKey).toBe("vitaminD");
  });
  it("with nothing low there are three tiles, not an invented fourth", () => {
    const tiles = tilesFor({ entries: [], calories: 2000, markers: [m("ldl", "LDL cholesterol", 160, null, 100, "high"), m("vitamin_d", "Vitamin D", 50, 30, 100, "normal")] });
    expect(tiles.map((t) => t.id)).toEqual(["sugar", "saturatedFat", "omega3"]);
    expect(microChoice([])).toBeNull();
  });
});

describe("tile numbers and states", () => {
  const entries = [e("1 bowl of dal", { sugar: 30, saturatedFat: 4 }), e("2 piece of roti", { sugar: 14, saturatedFat: 17 }), e("1 cup of tea", {})];
  const tiles = tilesFor({ entries, calories: 2000, markers: [m("ldl", "LDL cholesterol", 160, null, 100, "high")] });
  const by = (id) => tiles.find((t) => t.id === id);
  it("sums only foods that have an estimate and says the day is partly tracked", () => {
    expect(by("sugar")).toMatchObject({ value: 44, target: 50, state: "partial", level: "near" });
    expect(by("saturatedFat")).toMatchObject({ value: 21, target: 16, level: "over" }); // lowered limit with high LDL
    expect(by("saturatedFat").reason).toBe("Your LDL cholesterol is high, so we lowered your limit to 7 out of every 100 calories. Try dal, vegetables and nuts instead of ghee, butter and fried snacks.");
  });
  it("a tile with no data is 'none', not a false zero, and shows no progress", () => {
    const none = tilesFor({ entries: [e("x", {})], calories: 2000, markers: [m("vitamin_d", "Vitamin D", 5, 30, 100, "low")] });
    expect(none.find((t) => t.id === "omega3")).toMatchObject({ state: "none", pct: 0, value: 0, missing: 1 });
    expect(none.find((t) => t.id === "sugar").state).toBe("none");
  });
  it("the sheet lists today's foods by contribution and counts the ones without an estimate", () => {
    const c = contributions(entries, "sugar");
    expect(c.known.map((k) => [k.dish, k.grams])).toEqual([["1 bowl of dal", 30], ["2 piece of roti", 14]]);
    expect(c.unknownCount).toBe(1);
    expect(contributions([], "omega3")).toEqual({ known: [], unknownCount: 0 });
  });
  it("vitamin and mineral tiles list good sources by food class, not amounts", () => {
    expect(sourcesToday([e("1 bowl of rajma curry", {}), e("1 piece of apple", {})], "iron")).toEqual(["1 bowl of rajma curry"]);
    expect(sourcesToday([e("x", {})], null)).toEqual([]);
  });
});

describe("the Nutrition page and the Health page after the direction change", () => {
  it("the For you card is gone, the tiles sit below the unchanged ring and bars, and a Food pill leads to the food tab", () => {
    const nut = read("src/pages/NutritionTracker.jsx");
    expect(nut).not.toMatch(/ForYouCard|For you/);
    expect(nut.indexOf("<DaySummary")).toBeLessThan(nut.indexOf("<HealthTiles"));
    expect(nut.indexOf("<HealthTiles")).toBeLessThan(nut.indexOf("<MealsCard"));
    expect(nut).toMatch(/foodTo=\{.*foodTabLink\(\)/);
    expect(read("src/components/AreaMeta.jsx")).toMatch(/Salad/);
  });
  it("the macro chart carries no health notes or extra bars", () => {
    const nut = read("src/pages/NutritionTracker.jsx");
    expect(nut).not.toMatch(/Lowered because|Raised because|ExtraBars/);
    const day = nut.slice(nut.indexOf("function DaySummary"), nut.indexOf("export default function NutritionTracker"));
    expect(day).not.toMatch(/sugar|saturated|omega|health/i);
  });
  it("tiles are marked as suggested and estimated with a robot icon, but the estimate wording is in the sheet", () => {
    const src = read("src/components/health/HealthTiles.jsx");
    expect(src).toMatch(/Bot/);
    expect(TILE_TITLE).toBe("Suggested from your lab report (estimate)");
    expect(src).toMatch(/AI estimates/);
  });
  it("the Health page has no delete-all link or flow", () => {
    for (const f of ["src/pages/Health.jsx", "src/components/health/HealthViews.jsx", "src/components/health/ConsentCard.jsx"]) expect(read(f), f).not.toMatch(/Delete all my health data|deleteAllHealthData|wipe/);
    expect(read("src/pages/Health.jsx")).toMatch(/HISTORY_HEALTH_PATH/); // the History pill lists the saved reports
    expect(read("src/components/health/HealthHistory.jsx")).toMatch(/deleteReport/);
  });
});

describe("what a tile says", () => {
  const markers = [m("ldl", "LDL cholesterol", 160, null, 100, "high"), m("vitamin_d", "Vitamin D", 12, 30, 100, "low")];
  const by = (entries, id) => tilesFor({ entries, calories: 2000, sex: "female", markers }).find((t) => t.id === id);
  it("nothing logged yet is a real zero, not 'Not tracked'", () => {
    expect(tileText(by([], "sugar"))).toBe("0 / under 50 g");
    expect(tileText(by([], "omega3"))).toBe("0 / goal 1.1 g");
    expect(tileText(by([], "vitaminD"))).toBe("0 / goal 18.8 µg");
  });
  it("foods logged without estimates say how many are not estimated yet", () => {
    expect(tileText(by([e("a", {}), e("b", {})], "sugar"))).toBe("2 not estimated yet · under 50 g");
  });
  it("some estimated: the sum and how many are not", () => {
    expect(tileText(by([e("a", { sugar: 12 }), e("b", {})], "sugar"))).toBe("12 / under 50 g · 1 not estimated");
    expect(tileText(by([e("a", { sugar: 12 })], "sugar"))).toBe("12 / under 50 g");
  });
  it("vitamin D from food is summed in micrograms; iron and B12 have no intake data and say so", () => {
    expect(tileText(by([e("egg", { vitaminD: 1.1 })], "vitaminD"))).toBe("1.1 / goal 18.8 µg");
    const iron = tilesFor({ entries: [e("a", {})], calories: 2000, markers: [m("ferritin", "Ferritin", 10, 30, 400, "low")] }).find((t) => t.id === "iron");
    expect(tileText(iron)).toMatch(/^Not tracked yet · goal /);
  });
  it("a tile's foods: lower choices for limits, helpful foods for goals, sorted by the nutrient", () => {
    const g = tilesFor({ entries: [], calories: 2000, markers });
    expect(tileCard(g.find((t) => t.id === "sugar"))).toMatchObject({ by: "sugar", easeOff: ["addedSugar", "highGI"] });
    expect(tileCard(g.find((t) => t.id === "omega3"))).toMatchObject({ by: "omega3", focus: ["ala"] });
    expect(tileCard(g.find((t) => t.id === "omega3"), "fish")).toMatchObject({ by: "epaDha", focus: ["fishOmega3"] });
    expect(tileCard(g.find((t) => t.id === "vitaminD"))).toMatchObject({ by: "vitaminD", focus: ["vitD"] });
  });
});
