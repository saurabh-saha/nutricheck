import { describe, it, expect } from "vitest";
import { rangeBar, splitResults, groupRows, reasonChip, countRows, COLLAPSE_AT, GROUP_LABEL } from "../../src/utils/health/results.js";
import { guidanceFor, hasFoodAngle } from "../../src/utils/health/rules.js";
import { HEALTH_PATH, healthEditLink } from "../../src/utils/health/routes.js";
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
    expect(other).toEqual(["mpv", "pdw", "platelets", "plcr"]);
    expect(hasFoodAngle("platelets")).toBe(false);
    expect(hasFoodAngle("ldl")).toBe(true);
  });
  it("the food sheet's notices leave the blood-count items out, and the doctor line counts only what is shown", () => {
    expect(guidance.foodNotices.map((n) => n.marker.key).sort()).toEqual(["ldl", "total_cholesterol", "vitamin_d"]);
    expect(guidance.notices.length).toBe(7);
  });
  it("a severe result without a food angle is never hidden", () => {
    const g = guidanceFor([mk("Platelet Count", 30, 150, 410, "10^3/µL")]);
    expect(g.foodNotices.map((n) => n.level)).toEqual(["severe"]);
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
    expect(GROUP_LABEL.Other).toBe("Other results");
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
});

describe("routes", () => {
  it("an edit link points at the Health results", () => {
    expect(healthEditLink("abc")).toBe(`${HEALTH_PATH}?edit=abc`);
    expect(HEALTH_PATH).toBe("/health");
  });
});

import { rangeScale } from "../../src/utils/health/results.js";
describe("rangeScale: zones and positions on a clamped axis", () => {
  const tones = (s) => s.zones.map((z) => z.tone);
  it("an upper limit only: green from the left to the limit, then amber, then red", () => {
    const s = rangeScale({ value: 166.6, low: null, high: 100 });
    expect(tones(s)).toEqual(["ok", "mild", "far"]);
    expect(s.zones[0]).toMatchObject({ from: 0, to: 50 });
    expect(s.tone).toBe("far");
    expect(s.now).toBeGreaterThan(50);
  });
  it("a lower limit only: red, amber, then green to the right", () => {
    const s = rangeScale({ value: 8, low: 30, high: null });
    expect(tones(s)).toEqual(["far", "mild", "ok"]);
    expect(s.zones[2]).toMatchObject({ to: 100 });
    expect(s.tone).toBe("far");
    expect(rangeScale({ value: 28, low: 30, high: null }).tone).toBe("mild");
  });
  it("both limits: five zones, symmetric, with an in-range value green", () => {
    const s = rangeScale({ value: 15, low: 10, high: 20 });
    expect(tones(s)).toEqual(["far", "mild", "ok", "mild", "far"]);
    expect(s.tone).toBe("ok");
    expect(s.now).toBeCloseTo(50, 5);
  });
  it("a value beyond the axis is clamped to the end and says which end", () => {
    expect(rangeScale({ value: 9999, low: null, high: 100 })).toMatchObject({ now: 100, beyond: "high" });
    expect(rangeScale({ value: 0.1, low: 30, high: 40 })).toMatchObject({ now: 0, beyond: "low" });
    expect(rangeScale({ value: 150, low: null, high: 100 }).beyond).toBeNull();
  });
  it("baseline, now and goal keep their order to scale", () => {
    const s = rangeScale({ value: 150, low: null, high: 100, goal: 100, baseline: 190 });
    expect(s.goal).toBeCloseTo(50, 5);
    expect(s.baseline).toBeGreaterThan(s.now);
    expect(s.now).toBeGreaterThan(s.goal);
    expect(rangeScale({ value: 150, low: null, high: 100, goal: 100 }).baseline).toBeNull();
  });
  it("no usable range gives no scale", () => {
    expect(rangeScale({ value: 5, low: null, high: null })).toBeNull();
    expect(rangeScale({ value: 5, low: 0, high: null })).toBeNull();
  });
});
