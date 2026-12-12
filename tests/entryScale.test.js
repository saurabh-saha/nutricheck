import { describe, it, expect } from "vitest";
import { parseServing, buildLabel, unitsFor, rescale, stepFor } from "../src/utils/entryScale.js";

const omelette = { dish: "1 piece of Masala omelette", nutrition: { calories: 98, protein: 7, carbs: 1, fat: 7, fiber: 0 } };

describe("parseServing", () => {
  it("reads the amount, unit and name from the label", () => {
    expect(parseServing("1 piece of Masala omelette")).toEqual({ quantity: 1, unit: "piece", name: "Masala omelette", ok: true });
    expect(parseServing("1.5 bowl of dal")).toMatchObject({ quantity: 1.5, unit: "bowl", name: "dal" });
  });
  it("treats a label without an amount as one serving", () => {
    expect(parseServing("Mystery curry")).toEqual({ quantity: 1, unit: "serving", name: "Mystery curry", ok: false });
  });
  it("repairs the old doubled label", () => {
    expect(parseServing("4 piece of 4 piece of idli").name).toBe("idli");
  });
});

describe("buildLabel", () => {
  it("writes the label the app uses", () => {
    expect(buildLabel("Masala omelette", 2, "piece")).toBe("2 piece of Masala omelette");
    expect(buildLabel("dal", 1.5, "bowl")).toBe("1.5 bowl of dal");
  });
  it("without a parsed amount, multiplies the name", () => {
    expect(buildLabel("Mystery curry", 1, "serving", false)).toBe("Mystery curry");
    expect(buildLabel("Mystery curry", 2, "serving", false)).toBe("2 × Mystery curry");
  });
});

describe("rescale", () => {
  const p = parseServing(omelette.dish);
  it("scales everything in proportion to the amount it was logged with", () => {
    expect(rescale(omelette, p, 2, "piece")).toEqual({ calories: 196, protein: 14, carbs: 2, fat: 14, fiber: 0 });
    expect(rescale(omelette, p, 0.5, "piece")).toMatchObject({ calories: 49, protein: 3.5 });
  });
  it("cannot switch unit without weight data, and rejects zero", () => {
    expect(rescale(omelette, p, 100, "g")).toBeNull();
    expect(rescale(omelette, p, 0, "piece")).toBeNull();
    expect(unitsFor(omelette, p)).toEqual(["piece"]);
  });
  it("with per-100 g data, any known unit works", () => {
    const e = { ...omelette, per100g: { calories: 196, protein: 14, carbs: 2, fat: 14 }, unitGrams: { piece: 50 } };
    expect(rescale(e, p, 100, "g")).toMatchObject({ calories: 196, protein: 14 });
    expect(rescale(e, p, 2, "piece")).toMatchObject({ calories: 196 });
    expect(unitsFor(e, p)).toEqual(["piece", "g"]);
  });
  it("steps in tens for grams and ml, by one for counts, halves only below 1 or when already fractional (F-013)", () => {
    expect(stepFor("g")).toBe(10);
    expect(stepFor("ml", 250, -1)).toBe(10);
    expect(stepFor("piece", 2, 1)).toBe(1); // 2 -> 3
    expect(stepFor("piece", 2, -1)).toBe(1);
    expect(stepFor("bowl", 1, -1)).toBe(0.5); // 1 -> 0.5
    expect(stepFor("bowl", 0.5, 1)).toBe(0.5); // 0.5 -> 1
    expect(stepFor("piece", 2.5, 1)).toBe(0.5); // 2.5 -> 3
  });
});

describe("deleteQuestion (F-014)", () => {
  it("names the food and the day and says it can't be undone", async () => {
    const { deleteQuestion } = await import("../src/utils/entryScale.js");
    const q = deleteQuestion({ dish: "2 piece of roti", date: "2026-12-12" });
    expect(q).toContain('Delete "2 piece of roti" from');
    expect(q).toContain("This can't be undone.");
  });
});

describe("displayLabel (F-017)", () => {
  it("pluralises the unit for display only", async () => {
    const { displayLabel } = await import("../src/utils/units.js");
    expect(displayLabel("2 piece of roti")).toBe("2 pieces of roti");
    expect(displayLabel("2.5 piece of Roti")).toBe("2.5 pieces of Roti");
    expect(displayLabel("2 bowl of dal")).toBe("2 bowls of dal");
    expect(displayLabel("1 piece of roti")).toBe("1 piece of roti");
    expect(displayLabel("100 g of dal")).toBe("100 g of dal");
    expect(displayLabel("poha")).toBe("poha");
    expect(displayLabel("4 piece of 4 piece of idli")).toBe("4 pieces of idli");
  });
});
