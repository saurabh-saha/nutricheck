import { describe, it, expect } from "vitest";
import { rangeBar, splitResults, groupRows, reasonChip, countRows, COLLAPSE_AT, GROUP_LABEL } from "../../src/utils/health/results.js";
import { guidanceFor, hasFoodAngle } from "../../src/utils/health/rules.js";
import { doctorLine, focusSummary } from "../../src/utils/health/summary.js";
import { HEALTH_PATH, FOOD_FOCUS_ID, DOCTOR_NOTES_ID, OTHER_RESULTS_ID, healthLink, healthEditLink } from "../../src/utils/health/routes.js";
import { cleanMarker } from "../../src/utils/health/markers.js";

// Made-up results.
const mk = (name, value, low, high, unit = "") => cleanMarker({ name, value, low, high, unit });

describe("rangeBar", () => {
  it("both limits: the usual range is the middle half; low and high land on each side of it", () => {
    const low = rangeBar({ value: 5, low: 10, high: 20 }), ok = rangeBar({ value: 15, low: 10, high: 20 }), high = rangeBar({ value: 25, low: 10, high: 20 });
    expect([ok.bandStart, ok.bandEnd]).toEqual([25, 75]);
    expect(low.dot).toBeLessThan(25);
    expect(ok.dot).toBeGreaterThan(25); expect(ok.dot).toBeLessThan(75);
    expect(high.dot).toBeGreaterThan(75);
  });
  it("one limit: the safe side is half the bar", () => {
    expect(rangeBar({ value: 150, low: null, high: 100 })).toMatchObject({ bandStart: 0, bandEnd: 50 });
    expect(rangeBar({ value: 150, low: null, high: 100 }).dot).toBeGreaterThan(50);
    expect(rangeBar({ value: 20, low: 40, high: null })).toMatchObject({ bandStart: 50, bandEnd: 100 });
    expect(rangeBar({ value: 20, low: 40, high: null }).dot).toBeLessThan(50);
  });
  it("keeps the dot on the bar, however far out, and gives nothing without a usable range", () => {
    expect(rangeBar({ value: 9999, low: null, high: 100 }).dot).toBeLessThanOrEqual(97);
    expect(rangeBar({ value: -50, low: 10, high: 20 }).dot).toBeGreaterThanOrEqual(3);
    expect(rangeBar({ value: 5, low: null, high: null })).toBeNull();
    expect(rangeBar({ value: 5, low: 0, high: null })).toBeNull();
  });
});

describe("food or other", () => {
  const guidance = guidanceFor([
    mk("LDL Cholesterol", 160, null, 100, "mg/dL"), mk("Total Cholesterol", 240, null, 200, "mg/dL"), mk("Vitamin D", 22, 30, 100, "ng/mL"),
    mk("Platelet Count", 130, 150, 410, "10^3/µL"), mk("MPV", 14.5, 9.3, 12.1, "fL"), mk("PDW", 31, 8.3, 25, "fL"), mk("P-LCR", 65, 18, 50, "%"),
  ]);
  it("only markers with a food angle are food rows; blood-count items are 'other'", () => {
    const food = guidance.results.food.flatMap((g) => g.rows.map((r) => r.key)).sort();
    const other = guidance.results.other.flatMap((g) => g.rows.map((r) => r.key)).sort();
    expect(food).toEqual(["ldl", "total_cholesterol", "vitamin_d"]);
    expect(other).toEqual(["other:mpv", "other:p-lcr", "other:pdw", "platelets"]);
    expect(hasFoodAngle("platelets")).toBe(false);
    expect(hasFoodAngle("ldl")).toBe(true);
  });
  it("the food sheet's notices leave the blood-count items out, and the doctor line counts only what is shown", () => {
    expect(guidance.foodNotices.map((n) => n.marker.key).sort()).toEqual(["ldl", "total_cholesterol", "vitamin_d"]);
    expect(doctorLine(guidance.foodNotices).text).toBe("3 results to mention to your doctor");
    expect(guidance.notices.length).toBe(7);
  });
  it("a severe result without a food angle is never hidden", () => {
    const g = guidanceFor([mk("Platelet Count", 30, 150, 410, "10^3/µL")]);
    expect(g.foodNotices.map((n) => n.level)).toEqual(["severe"]);
    expect(doctorLine(g.foodNotices).level).toBe("severe");
  });
  it("rows carry what the table needs and nothing like a sentence", () => {
    const row = guidance.results.food.flatMap((g) => g.rows).find((r) => r.key === "ldl");
    expect(row).toMatchObject({ name: "LDL cholesterol", value: 160, unit: "mg/dL", dir: "high", usual: "up to 100", group: "Cholesterol and lipids" });
    expect(row.bar.dot).toBeGreaterThan(50);
  });
});

describe("order and groups", () => {
  it("severe first, then by how far outside the range", () => {
    const g = guidanceFor([mk("LDL Cholesterol", 125, null, 100, "mg/dL"), mk("Total Cholesterol", 260, null, 200, "mg/dL"), mk("Triglycerides", 600, null, 150, "mg/dL")]);
    expect(g.results.food[0].rows.map((r) => [r.key, r.level])).toEqual([["triglycerides", "severe"], ["total_cholesterol", "mention"], ["ldl", "mention"]]);
  });
  it("groups by area, worst group first, and long groups start collapsed", () => {
    expect(COLLAPSE_AT).toBe(4);
    const rows = (n, group) => Array.from({ length: n }, (_, i) => ({ key: `${group}${i}`, name: `${group}${i}`, level: "mention", deviation: 0.2 + i / 100, group }));
    const groups = groupRows([...rows(2, "Vitamins"), ...rows(5, "Blood count")]);
    expect(groups.map((g) => [g.label, g.rows.length, g.collapsed])).toEqual([["Blood count", 5, true], ["Vitamins", 2, false]]);
    expect(groups.find((g) => g.label === "Blood count").collapsed).toBe(true);
    expect(groups.find((g) => g.label === "Vitamins").collapsed).toBe(false);
    expect(Object.values(GROUP_LABEL)).toContain("Cholesterol and lipids");
  });
  it("check-this-value notices are separate from the rows", () => {
    const g = guidanceFor([mk("LDL Cholesterol", 160, null, 100, "mg/dL"), mk("HDL Cholesterol", 40, 40, null, "mg/dL"), mk("LDL/HDL Ratio", 9, 0, 3)]);
    expect(g.results.check.map((n) => n.marker.key)).toEqual(["ldl_hdl_ratio"]);
    expect(countRows(g.results.food)).toBe(1);
  });
  it("splitResults copes with nothing", () => {
    expect(splitResults([], () => true)).toEqual({ food: [], other: [], check: [] });
  });
});

describe("reason chips and counts", () => {
  it("is a short marker name, the value and the direction", () => {
    expect(reasonChip(mk("LDL Cholesterol", 166.6, null, 100), "high")).toBe("LDL 166.6 · high");
    expect(reasonChip(mk("Ferritin", 12, 30, 400), "low")).toBe("Ferritin 12 · low");
  });
  it("the badge, the link and the rows agree: total is every focus area, shown is what is on the card", () => {
    const g = guidanceFor([mk("LDL Cholesterol", 160, null, 100), mk("Ferritin", 12, 30, 400), mk("Vitamin D", 20, 30, 100)]);
    expect(g.cards).toHaveLength(3);
    expect(focusSummary(g.cards)).toEqual({ total: 3, shown: 2, hidden: 1 });
    expect(focusSummary(g.cards, { rows: 99 })).toEqual({ total: 3, shown: 3, hidden: 0 });
    expect(focusSummary(g.cards.slice(0, 2))).toEqual({ total: 2, shown: 2, hidden: 0 });
    expect(focusSummary(undefined)).toEqual({ total: 0, shown: 0, hidden: 0 });
  });
});

describe("routes", () => {
  it("every health link comes from one place", () => {
    expect(healthLink(FOOD_FOCUS_ID)).toBe(`${HEALTH_PATH}#food-focus`);
    expect(healthLink(DOCTOR_NOTES_ID)).toBe(`${HEALTH_PATH}#doctor-notes`);
    expect(healthLink(OTHER_RESULTS_ID)).toBe(`${HEALTH_PATH}#other-results`);
    expect(healthLink()).toBe(HEALTH_PATH);
    expect(HEALTH_PATH).toBe("/profile/health");
    expect(healthEditLink("abc")).toBe(`${HEALTH_PATH}?edit=abc`);
  });
});
