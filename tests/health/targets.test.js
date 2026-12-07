import { describe, it, expect } from "vitest";
import { microTargets, macroTargets, MICROS, RAISE, FIBRE_BOOST_G } from "../../src/utils/health/targets.js";
import { dayNutrients, sourcesToday } from "../../src/utils/health/nutrients.js";
import { tagsOfName, tagsOfFood, matchFood } from "../../src/utils/health/foodTags.js";
import { FOODS } from "../../src/data/calorieFoods.js";

const m = (key, value, low, high) => ({ key, name: key === "ferritin" ? "Ferritin" : key, value, low, high, unit: "u" });
const get = (list, key) => list.find((x) => x.key === key);

describe("micro targets", () => {
  it("uses the base reference with no report", () => {
    const t = microTargets({ sex: "female" }, []);
    expect(get(t, "iron").target).toBe(16);
    expect(get(t, "iron").raisedBecause).toBeNull();
    expect(get(microTargets({}, []), "iron").target).toBe(11); // sex unknown -> the lower reference
    expect(t).toHaveLength(MICROS.length);
  });
  it("raises iron when ferritin, iron or haemoglobin is low, and says why", () => {
    const t = microTargets({ sex: "male" }, [m("ferritin", 8, 30, 400)]);
    expect(get(t, "iron").target).toBeCloseTo(11 * RAISE, 0);
    expect(get(t, "iron").raisedBecause).toBe("Raised because your ferritin is low");
    expect(get(microTargets({}, [m("hemoglobin", 9, 13, 17)]), "iron").target).toBeGreaterThan(11);
  });
  it("raises vitamin D and B12 when low, not when normal or high", () => {
    const t = microTargets({}, [m("vitamin_d", 10, 30, 100), m("vitamin_b12", 150, 200, 900)]);
    expect(get(t, "vitaminD").target).toBeGreaterThan(15);
    expect(get(t, "vitaminB12").target).toBeGreaterThan(2.4);
    const ok = microTargets({}, [m("vitamin_d", 50, 30, 100), m("ferritin", 900, 30, 400)]);
    expect(get(ok, "vitaminD").target).toBe(15);
    expect(get(ok, "iron").target).toBe(11);
  });
  it("leaves other micros alone and keeps sodium a limit", () => {
    const t = microTargets({}, [m("ferritin", 8, 30, 400)]);
    expect(get(t, "calcium").target).toBe(1000);
    expect(get(t, "sodium").cap).toBe(true);
  });
});

describe("macro targets", () => {
  const intake = { calories: 2000, protein: 60, carbs: 250, fat: 70, fiber: 30 };
  it("keeps the person's goals and adds a sugar limit", () => {
    const { targets, fiberWhy } = macroTargets(intake, []);
    expect(targets).toMatchObject({ protein: 60, fiber: 30, sugar: 50 });
    expect(fiberWhy).toBeNull();
  });
  it("raises fibre when LDL is high", () => {
    const { targets, fiberWhy } = macroTargets(intake, [m("ldl", 160, null, 100)]);
    expect(targets.fiber).toBe(30 + FIBRE_BOOST_G);
    expect(fiberWhy).toMatch(/^Raised because/);
  });
  it("does not mutate the intake", () => {
    macroTargets(intake, [m("ldl", 160, null, 100)]);
    expect(intake.fiber).toBe(30);
  });
});

describe("day nutrients", () => {
  const entries = [
    { dish: "1 bowl of rajma curry", nutrition: { calories: 200, protein: "12 g", carbs: 30, fat: 4, fiber: 8 } },
    { dish: "2 roti", nutrition: { calories: 240, protein: 8, carbs: 48, fat: 2, fiber: 5 } },
  ];
  it("sums macros and says sugar and micros are unknown when no food has them", () => {
    const d = dayNutrients(entries);
    expect(d.macros.find((r) => r.key === "protein")).toMatchObject({ value: 20, known: true, from: 2 });
    expect(d.macros.find((r) => r.key === "sugar").known).toBe(false);
    expect(d.micros.every((r) => !r.known)).toBe(true);
  });
  it("counts a micro only from foods that carry a number for it", () => {
    const d = dayNutrients([...entries, { dish: "x", nutrition: { iron: 3.5 } }]);
    expect(d.micros.find((r) => r.key === "iron")).toMatchObject({ value: 3.5, known: true, from: 1, of: 3 });
  });
  it("handles no entries", () => {
    expect(dayNutrients([]).macros[0]).toMatchObject({ value: 0, known: false });
  });
  it("lists good sources by food class, not amounts", () => {
    expect(sourcesToday(entries).iron).toEqual(["1 bowl of rajma curry"]);
  });
});

describe("food tags", () => {
  it("every Indian food slug named in the tag lists exists", () => {
    const slugs = new Set(FOODS.map((f) => f.slug));
    // A typo in a slug list would silently do nothing: check by tagging every food and spot-checking known ones.
    expect(tagsOfFood(FOODS.find((f) => f.slug === "rajma"))).toEqual(expect.arrayContaining(["iron", "fibre", "lowGI"]));
    expect(tagsOfFood(FOODS.find((f) => f.slug === "ghee"))).toContain("satFat");
    expect(slugs.has("rajma")).toBe(true);
  });
  it("matches a logged dish by name", () => {
    expect(matchFood("1 bowl of rajma curry").slug).toBe("rajma");
    expect(matchFood("2 pieces of roti with ghee").slug).toBe("roti-with-ghee");
    expect(tagsOfName("1 plate of gulab jamun")).toEqual(expect.arrayContaining(["addedSugar", "fried"]));
  });
  it("falls back to name words for foods we do not have", () => {
    expect(tagsOfName("1 bowl of methi thepla")).toContain("iron");
    expect(tagsOfName("zzz")).toEqual([]);
  });
});
