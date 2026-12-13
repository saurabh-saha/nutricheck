import { describe, it, expect } from "vitest";
import { fuzzyFilter } from "../src/utils/fuzzy.js";
import { EXERCISES, caloriesBurned, describeAmount, exerciseById } from "../src/utils/exercises.js";

const find = (q) => fuzzyFilter(q, EXERCISES, (e) => e.name).map((e) => e.id);

describe("F-403: cardio can be found by name and logged with a duration", () => {
  const cases = { walking: "walk", running: "run", jogging: "run", cycling: "cycle", swimming: "swim", rowing: "rowing", skipping: "skipping", "stair climbing": "stairs", elliptical: "elliptical" };
  for (const [q, id] of Object.entries(cases)) it(`"${q}" finds ${id} locally`, () => expect(find(q)).toContain(id));
  it("a 30 minute moderate walk burns a sane amount for 70 kg", () => {
    const k = caloriesBurned(exerciseById("walk"), { minutes: 30, intensity: "moderate" }, 70);
    expect(k).toBeGreaterThan(80); expect(k).toBeLessThan(200);
  });
  it("an optional distance is shown and does not change the calories", () => {
    const a = { minutes: 30, intensity: "moderate" };
    expect(describeAmount(exerciseById("run"), { ...a, km: 4 })).toBe("30 min · 4 km");
    expect(caloriesBurned(exerciseById("run"), { ...a, km: 4 }, 70)).toBe(caloriesBurned(exerciseById("run"), a, 70));
  });
});

describe("F-413: rowing and circuit moderate use the published Compendium figures", () => {
  it("moderate MET is 4.8 (rowing) and 4.3 (circuit), and light < moderate < hard", () => {
    const r = exerciseById("rowing").met, c = exerciseById("circuit").met;
    expect(r[1]).toBe(4.8); expect(c[1]).toBe(4.3);
    for (const m of [r, c]) { expect(m[0]).toBeLessThan(m[1]); expect(m[1]).toBeLessThan(m[2]); }
  });
  it("15 min of moderate rowing at 70 kg is (4.8 - 1) x 70 x 0.25 = 66 kcal", () => {
    expect(caloriesBurned(exerciseById("rowing"), { minutes: 15, intensity: "moderate" }, 70)).toBe(Math.round(3.8 * 70 * 0.25));
  });
});
