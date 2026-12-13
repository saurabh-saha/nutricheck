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
