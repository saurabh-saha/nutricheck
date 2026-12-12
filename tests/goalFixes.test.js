import { describe, it, expect } from "vitest";
import { calculatePersonalizedIntake } from "../src/utils/nutritionHistory.jsx";
import { recommendedTargets, planFor } from "../src/utils/goals.js";
import { bodyFieldError, inBodyRange } from "../src/utils/bodyRanges.js";
import { leavesPage } from "../src/utils/leaveGuard.js";

const person = { age: 30, sex: "female", height: 170, weight: 70, activityLevel: 1.375 };
const here = { href: "https://app.test/nutrition/goals", origin: "https://app.test", pathname: "/nutrition/goals", search: "" };
const link = (href, extra = {}) => ({ href, hasAttribute: () => false, ...extra });

describe("onboarding and Goals agree (F-006, F-032)", () => {
  it("carbs are the same number in both", () => {
    const onboarding = calculatePersonalizedIntake({ ...person, goal: "maintain" });
    expect(onboarding.calories).toBe(1996);
    expect(onboarding.carbs).toBe(recommendedTargets(1996).carbs);
    expect(onboarding.carbs).toBe(248);
  });
  it("lose weight still saves the 500 kcal cut", () => {
    expect(calculatePersonalizedIntake({ ...person, goal: "lose" })).toMatchObject({ calories: 1496, protein: 75, fat: 50, carbs: 187, fiber: 21 });
  });
});

describe("a goal weight equal to the weight is maintenance, however the weight changes (F-036)", () => {
  it("75 kg with a 75 kg goal keeps maintenance for 75 kg", () => {
    const plan = planFor({ ...person, weight: 75 }, 75, "steady");
    expect(plan.goal).toBe("maintain");
    expect(plan.calories).toBe(Math.round(plan.maintenance));
  });
  it("the old 70 kg goal against 75 kg was a loss plan (the bug)", () => {
    expect(planFor({ ...person, weight: 75 }, 70, "steady").goal).toBe("lose");
  });
});

describe("body values (F-001, F-037)", () => {
  it("accepts only values in range", () => {
    expect(inBodyRange("weight", "70.5")).toBe(true);
    for (const v of ["0", "-5", "500", "", "abc"]) expect(inBodyRange("weight", v)).toBe(false);
    expect(inBodyRange("age", "8")).toBe(false);
    expect(inBodyRange("height", "17")).toBe(false);
  });
  it("explains the ones that are not", () => {
    expect(bodyFieldError("weight", "500")).toBe("Enter 20–300 kg");
    expect(bodyFieldError("weight", "", true)).toBe("Enter 20–300 kg"); // "e" or "abc" in a number box
    expect(bodyFieldError("age", "8")).toBe("NutriCheck is for ages 13 and up");
    expect(bodyFieldError("height", "17")).toBe("Enter 100–250 cm");
    expect(bodyFieldError("weight", "")).toBe("");
    expect(bodyFieldError("weight", "70.5")).toBe("");
  });
});

describe("leaving a page with unsaved changes (F-031)", () => {
  it("a link to another page leaves; a #hash, another site or a new tab do not", () => {
    expect(leavesPage(link("https://app.test/nutrition"), here)).toBe(true);
    expect(leavesPage(link("https://app.test/nutrition/goals#water"), here)).toBe(false);
    expect(leavesPage(link("https://other.test/"), here)).toBe(false);
    expect(leavesPage(link("https://app.test/nutrition", { target: "_blank" }), here)).toBe(false);
    expect(leavesPage(null, here)).toBe(false);
  });
});
