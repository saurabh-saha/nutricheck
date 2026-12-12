import { describe, it, expect } from "vitest";
import { suggestWater, waterGoalOf, fmtWater, waterPct, addWater, DEFAULT_WATER_ML } from "../src/utils/waterMath.js";

describe("water maths", () => {
  it("suggests about 35 ml per kg in whole glasses", () => {
    expect(suggestWater(70)).toBe(2500);
    expect(suggestWater(60)).toBe(2000);
  });
  it("falls back to 2 L without a usable weight, and stays within limits", () => {
    expect(suggestWater(undefined)).toBe(DEFAULT_WATER_ML);
    expect(suggestWater(0)).toBe(DEFAULT_WATER_ML);
    expect(suggestWater(300)).toBe(5000);
    expect(suggestWater(22)).toBe(1000);
  });
  it("uses the goal the person set, else the suggestion", () => {
    expect(waterGoalOf({ waterGoal: 3000, weight: 60 })).toBe(3000);
    expect(waterGoalOf({ weight: 80 })).toBe(2750);
    expect(waterGoalOf(null)).toBe(DEFAULT_WATER_ML);
  });
  it("formats ml and litres", () => {
    expect(fmtWater(0)).toBe("0 ml");
    expect(fmtWater(750)).toBe("750 ml");
    expect(fmtWater(1500)).toBe("1.5 L");
    expect(fmtWater(2000)).toBe("2 L");
    expect(fmtWater(2250)).toBe("2.25 L"); // not rounded up to 2.3 (F-022, F-025)
    expect(fmtWater(2750)).toBe("2.75 L");
  });
  it("gives the share of the goal, capped at 100", () => {
    expect(waterPct(500, 2000)).toBe(25);
    expect(waterPct(3000, 2000)).toBe(100);
    expect(waterPct(500, 0)).toBe(0);
  });
  it("adds and takes back water without going below zero", () => {
    expect(addWater(500, 250)).toBe(750);
    expect(addWater(200, -250)).toBe(0);
  });
});

import { mlOf, stepAmount, fmtAmount, glassFills } from "../src/utils/waterMath.js";

describe("adding water like food", () => {
  it("turns an amount and unit into ml", () => {
    expect(mlOf(1, "glass")).toBe(250);
    expect(mlOf(1.25, "glass")).toBe(313);
    expect(mlOf(1.5, "bottle")).toBe(750);
    expect(mlOf(2, "litre")).toBe(2000);
  });
  it("steps 1, 1.25, 1.5 and back", () => {
    expect(stepAmount(1, 1)).toBe(1.25);
    expect(stepAmount(1.25, 1)).toBe(1.5);
    expect(stepAmount(1.5, -1)).toBe(1.25);
    expect(stepAmount(0.25, -1)).toBe(0.25);
    expect(stepAmount(6, 1)).toBe(6);
  });
  it("writes amounts as people say them", () => {
    expect(fmtAmount(0.25)).toBe("¼");
    expect(fmtAmount(1)).toBe("1");
    expect(fmtAmount(1.25)).toBe("1¼");
    expect(fmtAmount(2.5)).toBe("2½");
  });
  it("fills glasses one after another", () => {
    expect(glassFills(0, 1000)).toEqual([0, 0, 0, 0]);
    expect(glassFills(375, 1000)).toEqual([1, 0.5, 0, 0]);
    expect(glassFills(5000, 500)).toEqual([1, 1]);
  });
});

import { normalizeDay, addLog, removeLog, editLog, emptyDay } from "../src/utils/waterMath.js";

describe("water logs with times", () => {
  it("reads an old plain number as one earlier drink", () => {
    const d = normalizeDay(1500);
    expect(d.ml).toBe(1500);
    expect(d.logs).toEqual([{ id: "before", ml: 1500, at: null }]);
    expect(normalizeDay(undefined)).toEqual(emptyDay());
  });
  it("adds drinks with their time and keeps the total", () => {
    let d = addLog(emptyDay(), 250, 1000, "a");
    d = addLog(d, 375, 2000, "b");
    expect(d.ml).toBe(625);
    expect(d.logs).toEqual([{ id: "a", ml: 250, at: 1000 }, { id: "b", ml: 375, at: 2000 }]);
  });
  it("ignores an empty add", () => {
    expect(addLog(emptyDay(), 0).logs).toEqual([]);
  });
  it("removes and edits one drink", () => {
    const d = addLog(addLog(emptyDay(), 250, 1, "a"), 500, 2, "b");
    expect(removeLog(d, "a").ml).toBe(500);
    expect(editLog(d, "b", 300).ml).toBe(550);
    expect(editLog(d, "b", 0).logs.map((l) => l.id)).toEqual(["a"]);
  });
});
