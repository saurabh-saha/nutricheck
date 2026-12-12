import { describe, it, expect } from "vitest";
import { parseServing, isRenamed, renameQuery, renamedEntry, applyEdit } from "../src/utils/entryScale.js";

const roti = parseServing("2 piece of roti");
const dal = { name: "Dal tadka", nutrition: { calories: 150, protein: 8, carbs: 20, fat: 4, fiber: 5 }, per100g: { calories: 60, protein: 3.2, carbs: 8, fat: 1.6, fiber: 2 }, unitGrams: { bowl: 250 }, defaultUnit: "bowl" };

describe("renaming a logged food (F-007, F-035)", () => {
  it("only counts a different food as a rename, not a capital letter", () => {
    expect(isRenamed("Roti", roti)).toBe(false);
    expect(isRenamed(" dal ", roti)).toBe(true);
  });
  it("looks up what was typed, at the typed amount if there is one", () => {
    expect(renameQuery("1 bowl dal", roti, 2, "piece")).toEqual({ food: "dal", quantity: 1, unit: "bowl" });
    expect(renameQuery("dal", roti, 2, "piece")).toEqual({ food: "dal", quantity: 2, unit: "piece" });
  });
  it("gives an entry with no unit the food's usual one", () => {
    expect(renameQuery("poha", parseServing("tea"), 1, "serving")).toEqual({ food: "poha", quantity: 1, unit: "bowl" });
  });
  it("saves the new food's own nutrition and portion data, not the old food's", () => {
    const out = renamedEntry({ food: "dal", quantity: 1, unit: "bowl" }, [dal]);
    expect(out.dish).toBe("1 bowl of dal");
    expect(out.nutrition.calories).toBe(150);
    expect(out.extras.per100g.calories).toBe(60);
    expect(out.extras.unitGrams).toEqual({ bowl: 250 });
  });
  it("clears the old per-100 g data when the answer has none", () => {
    const out = renamedEntry({ food: "dal", quantity: 1, unit: "bowl" }, [{ name: "Dal", nutrition: { calories: 150 } }]);
    expect(out.extras).toEqual({ per100g: null, unitGrams: null, defaultUnit: null });
  });
  it("saves nothing when the lookup has no usable answer", () => {
    expect(renamedEntry({ food: "x", quantity: 1, unit: "bowl" }, [])).toBeNull();
    expect(renamedEntry({ food: "x", quantity: 1, unit: "bowl" }, { name: "x" })).toBeNull();
  });
  it("puts a renamed food's portion data on the entry itself", () => {
    const e = applyEdit({ id: "a", dish: "old", per100g: { calories: 1 } }, { dish: "new", extras: { per100g: null } });
    expect(e).toEqual({ id: "a", dish: "new", per100g: null });
  });
});
