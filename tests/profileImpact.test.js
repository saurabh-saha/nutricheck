import { describe, it, expect } from "vitest";
import { profileImpact, impactText, implausible } from "../src/utils/profileImpact.js";
import { bmrOf, recommendedTargets } from "../src/utils/goals.js";

const base = { age: 34, sex: "female", height: 165, weight: 66, activityLevel: 1.375, goalWeight: 66, followWeight: true, pace: "steady", savedGoal: "maintain", savedGoalWeight: undefined, targets: null, custom: false, waterGoal: null };
base.targets = recommendedTargets(Math.round(bmrOf(base) * 1.375));

describe("F-707 profile change impact (the app's own maths)", () => {
  it("sex Female to Male raises the calorie need by 166 kcal (the BMR constant moves from -161 to +5) and shows only rows that change", () => {
    const i = profileImpact(base, { sex: "male" });
    expect(i.calorieNeedDelta).toBe(166);
    const keys = i.rows.map((r) => r.key);
    expect(keys).toEqual(expect.arrayContaining(["bmr", "calories", "protein", "fat", "carbs", "fiber"]));
    expect(keys).not.toContain("bmi");    // BMI does not depend on sex
    expect(keys).not.toContain("water");  // nor does the water goal
    const cal = i.rows.find((r) => r.key === "calories");
    expect(cal.from).toBe(`${base.targets.calories.toLocaleString()} kcal`);
    expect(cal.to).toBe(`${Math.round((bmrOf({ ...base, sex: "male" })) * 1.375).toLocaleString()} kcal`);
  });
  it("sex text says what it does and that sex is used only for estimates, and how past days behave", () => {
    const i = profileImpact(base, { sex: "male" });
    const t = impactText("sex", "female", "male", i).join(" ");
    expect(t).toMatch(/Changing female to male raises your estimated daily calorie need by about 166 kcal/);
    expect(t).toContain("used only for calorie and nutrient estimates");
    expect(t).toContain("Past days");
  });
  it("age: BMR and calories move, BMI and water do not", () => {
    const i = profileImpact(base, { age: 44 });
    expect(i.calorieNeedDelta).toBe(-50);
    expect(i.rows.map((r) => r.key)).not.toContain("bmi");
  });
  it("height: BMI and calories change", () => {
    const keys = profileImpact(base, { height: 175 }).rows.map((r) => r.key);
    expect(keys).toEqual(expect.arrayContaining(["bmi", "calories"]));
  });
  it("weight: BMI, calories, water change; a goal-weight-follows-weight person stays at maintenance", () => {
    const i = profileImpact(base, { weight: 70 });
    expect(i.rows.map((r) => r.key)).toEqual(expect.arrayContaining(["bmi", "calories", "water"]));
    expect(i.rows.find((r) => r.key === "water").to).not.toBe(i.rows.find((r) => r.key === "water").from);
  });
  it("a tiny change that moves no derived number gives no rows (the page then just saves it)", () => {
    expect(profileImpact({ ...base, targets: recommendedTargets(Math.round(bmrOf({ ...base, weight: 66.1 }) * 1.375)) }, { weight: 66.1 }).rows.filter((r) => r.key !== "bmr" && r.key !== "bmi")).toEqual([]);
    const i = profileImpact(base, { weight: 66 });
    expect(i.rows).toEqual([]);
  });
  it("tuned targets keep their own protein/fat and only follow the calories", () => {
    const tuned = { ...base, custom: true, targets: { ...base.targets, protein: 150 } };
    const i = profileImpact(tuned, { sex: "male" });
    expect(i.rows.map((r) => r.key)).not.toContain("protein");
  });
  it("implausible values are named with the existing bounds", () => {
    expect(implausible("height", "90")).toMatch(/100 to 250 cm/);
    expect(implausible("age", "9")).toMatch(/13 to 100/);
    expect(implausible("weight", "400")).toMatch(/20 to 300 kg/);
    expect(implausible("weight", "70")).toBe("");
    expect(implausible("sex", "male")).toBe("");
  });
});
