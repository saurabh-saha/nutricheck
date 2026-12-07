import { describe, it, expect } from "vitest";
import { severityOf, CRITICAL, MENTION_DEVIATION } from "../../src/utils/health/severity.js";

// Made-up results. unit is the catalogue unit unless a test says otherwise.
const mk = (key, value, low, high, unit = "") => ({ key, name: key, value, low, high, unit });
const lvl = (m) => severityOf(m).level;

describe("explicit limits: each side of the line", () => {
  const cases = [
    ["ldl", "high", 189, 190, "mg/dL", null, 100], ["hba1c", "high", 8.9, 9, "%", null, 5.7], ["glucose_fasting", "high", 249, 250, "mg/dL", null, 100],
    ["triglycerides", "high", 499, 500, "mg/dL", null, 150], ["total_cholesterol", "high", 299, 300, "mg/dL", null, 200], ["uric_acid", "high", 11.9, 12, "mg/dL", null, 7],
    ["tsh", "high", 9.9, 10, "µIU/mL", 0.4, 4.5], ["calcium", "high", 11.9, 12, "mg/dL", 8.5, 10.5], ["sodium", "high", 154, 155, "mmol/L", 135, 145], ["potassium", "high", 5.9, 6, "mmol/L", 3.5, 5.1], ["platelets", "high", 999, 1000, "10^3/µL", 150, 410],
  ];
  it.each(cases)("%s %s: %s is not severe, %s is", (key, _dir, below, at, unit, low, high) => {
    expect(lvl(mk(key, below, low, high, unit))).not.toBe("severe");
    expect(lvl(mk(key, at, low, high, unit))).toBe("severe");
  });
  const lows = [["hemoglobin", 8.1, 7.9, "g/dL", 13, 17], ["vitamin_d", 10, 9.9, "ng/mL", 30, 100], ["vitamin_b12", 150, 149, "pg/mL", 200, 900], ["calcium", 7, 6.9, "mg/dL", 8.5, 10.5], ["tsh", 0.1, 0.09, "µIU/mL", 0.4, 4.5], ["sodium", 125, 124, "mmol/L", 135, 145], ["potassium", 3, 2.9, "mmol/L", 3.5, 5.1], ["platelets", 50, 49, "10^3/µL", 150, 410]];
  it.each(lows)("%s low: %s is not severe, %s is", (key, ok, bad, unit, low, high) => {
    expect(lvl(mk(key, ok, low, high, unit))).not.toBe("severe");
    expect(lvl(mk(key, bad, low, high, unit))).toBe("severe");
  });
  it("every explicit limit is for a known direction", () => {
    for (const v of Object.values(CRITICAL)) for (const k of Object.keys(v)) expect(["low", "high"]).toContain(k);
  });
});

describe("only explicit limits can make a notice red", () => {
  it("a marker without an explicit limit is never severe, however far out", () => {
    expect(lvl(mk("mcv", 400, 83, 101, "fL"))).toBe("mention");
    expect(lvl(mk("esr", 500, 0, 15, "mm/hr"))).toBe("mention");
    expect(lvl(mk("albumin", 0.1, 3.5, 5, "g/dL"))).toBe("mention");
  });
  it("derived ratios are never severe, whatever their printed range", () => {
    // Made-up: a ratio value far outside a printed range still only reaches "mention".
    expect(lvl(mk("hdl_ldl_ratio", 0.25, 0.5, 3))).toBe("mention");
    expect(lvl(mk("ldl_hdl_ratio", 40, 0, 3))).toBe("mention");
    expect(lvl(mk("chol_hdl_ratio", 90, 0, 5))).toBe("mention");
    for (const k of ["ldl_hdl_ratio", "hdl_ldl_ratio", "chol_hdl_ratio"]) expect(CRITICAL[k]).toBeUndefined();
  });
  it("the added limits: each side of the line", () => {
    expect(lvl(mk("ferritin", 5, 30, 400, "ng/mL"))).not.toBe("severe");
    expect(lvl(mk("ferritin", 4.9, 30, 400, "ng/mL"))).toBe("severe");
    expect(lvl(mk("sgpt", 199, null, 40, "U/L"))).not.toBe("severe");
    expect(lvl(mk("sgpt", 200, null, 40, "U/L"))).toBe("severe");
    expect(lvl(mk("creatinine", 2.9, 0.6, 1.3, "mg/dL"))).not.toBe("severe");
    expect(lvl(mk("creatinine", 3, 0.6, 1.3, "mg/dL"))).toBe("severe");
  });
  it("an explicit limit is not applied to a result in another unit", () => {
    expect(lvl(mk("glucose_fasting", 250, null, 100, "mmol/L"))).not.toBe("severe");
    expect(lvl(mk("glucose_fasting", 250, null, 100, "mg/dL"))).toBe("severe");
  });
});

describe("the gentle 'mention' level", () => {
  it("starts at 10% beyond the nearest limit", () => {
    expect(MENTION_DEVIATION).toBe(0.1);
    expect(lvl(mk("ldl", 109, null, 100, "mg/dL"))).toBe("none");
    expect(lvl(mk("ldl", 110, null, 100, "mg/dL"))).toBe("mention");
    expect(lvl(mk("hemoglobin", 11.9, 13, 17, "g/dL"))).toBe("none"); // 8.5% below the lower limit
    expect(lvl(mk("hemoglobin", 11.6, 13, 17, "g/dL"))).toBe("mention"); // 10.8% below
  });
  it("in range or without a range is none", () => {
    expect(lvl(mk("ldl", 90, null, 100, "mg/dL"))).toBe("none");
    expect(lvl(mk("ldl", 500, null, null, "mg/dL"))).toBe("none");
  });
});
