import { describe, it, expect } from "vitest";
import { compactRows, doctorLine, focusCount, CARD_ROWS, ROW_CHIPS } from "../../src/utils/health/summary.js";
import { guidanceFor } from "../../src/utils/health/rules.js";

// Made-up results.
const m = (key, name, value, low, high, unit) => ({ key, name, value, low, high, unit });
const many = guidanceFor([
  m("ldl", "LDL cholesterol", 160, null, 100, "mg/dL"), m("total_cholesterol", "Total cholesterol", 240, null, 200, "mg/dL"),
  m("ferritin", "Ferritin", 20, 30, 400, "ng/mL"), m("hba1c", "HbA1c", 6.2, null, 5.7, "%"), m("uric_acid", "Uric acid", 8, null, 7, "mg/dL"),
]);

describe("compactRows", () => {
  it("shows at most two rows, each a title and at most four chips, no sentences", () => {
    expect(CARD_ROWS).toBe(2);
    expect(ROW_CHIPS).toBe(4);
    expect(many.cards.length).toBeGreaterThan(2);
    const rows = compactRows(many.cards);
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r.chips.length).toBeLessThanOrEqual(4);
      expect(Object.keys(r).sort()).toEqual(["chips", "id", "title"]); // no reasons, no advice
    }
  });
  it("puts what to eat more of before what to go easy on", () => {
    const row = compactRows(many.cards, { rows: 99 }).find((r) => r.title === "More fibre, less saturated fat");
    expect(row.title).toBe("More fibre, less saturated fat");
    expect(row.chips.map((c) => [c.tag, c.kind])).toEqual([["fibre", "more"], ["omega3", "more"], ["satFat", "less"], ["fried", "less"]]);
  });
  it("handles a card with few tags, no cards and no input", () => {
    expect(compactRows(guidanceFor([m("tsh", "TSH", 6, 0.4, 4.5, "µIU/mL")]).cards)[0].chips).toEqual([]);
    expect(compactRows([])).toEqual([]);
    expect(compactRows(undefined)).toEqual([]);
  });
  it("can be asked for every row (the expanded card)", () => {
    expect(compactRows(many.cards, { rows: 99 })).toHaveLength(many.cards.length);
  });
});

describe("doctorLine", () => {
  it("is one short line, red first", () => {
    const g = guidanceFor([m("ldl", "LDL cholesterol", 200, null, 100, "mg/dL"), m("hba1c", "HbA1c", 6.5, null, 5.7, "%")]);
    expect(doctorLine(g.notices)).toEqual({ level: "severe", text: "1 result to talk to your doctor about" });
  });
  it("says 'to mention' when nothing is severe, with the right plural", () => {
    expect(doctorLine(guidanceFor([m("ldl", "LDL cholesterol", 160, null, 100, "mg/dL")]).notices)).toEqual({ level: "mention", text: "1 result to mention to your doctor" });
    const two = guidanceFor([m("ldl", "LDL cholesterol", 160, null, 100, "mg/dL"), m("hba1c", "HbA1c", 6.5, null, 5.7, "%")]);
    expect(doctorLine(two.notices).text).toBe("2 results to mention to your doctor");
  });
  it("is null with nothing to say", () => {
    expect(doctorLine([])).toBeNull();
    expect(doctorLine(undefined)).toBeNull();
    expect(doctorLine(guidanceFor([m("ldl", "LDL cholesterol", 90, null, 100, "mg/dL")]).notices)).toBeNull();
  });
});

describe("focusCount", () => {
  it("counts food focus cards, not markers", () => {
    expect(focusCount(many)).toBe(many.cards.length);
    expect(focusCount(many)).toBeLessThan(many.items.length);
    expect(focusCount(undefined)).toBe(0);
  });
});
