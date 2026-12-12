import { describe, it, expect } from "vitest";
import { mergeLogDays } from "../src/utils/mergeLogDays.js";
import { normalizeDay as water } from "../src/utils/waterMath.js";
import { normalizeDay as mind } from "../src/utils/meditationMath.js";

const w = (...logs) => water({ logs: logs.map(([id, ml]) => ({ id, ml, at: 1 })) });
const m = (...logs) => mind({ logs: logs.map(([id, minutes]) => ({ id, minutes, at: 1 })) });

describe("F-300: guest water and the account's water for the same day are both kept", () => {
  const local = { d1: w(["g1", 750]), d2: w(["g2", 200]) };
  const remote = { d1: w(["a1", 500]) };
  it("adds up and lists every drink", () => {
    const { merged, changed } = mergeLogDays(local, remote, water);
    expect(merged.d1.ml).toBe(1250);
    expect(merged.d1.logs.map((l) => l.id).sort()).toEqual(["a1", "g1"]);
    expect(merged.d2.ml).toBe(200);
    expect(changed.sort()).toEqual(["d1", "d2"]);
  });
  it("running it twice (an interrupted sign-in) never doubles anything", () => {
    const once = mergeLogDays(local, remote, water).merged;
    const twice = mergeLogDays(once, remote, water); // device now holds the merge, the account still lacks it
    expect(twice.merged.d1.ml).toBe(1250);
    const afterUpload = mergeLogDays(twice.merged, twice.merged, water);
    expect(afterUpload.merged.d1.ml).toBe(1250);
    expect(afterUpload.changed).toEqual([]);
  });
  it("a day the account has with no extra local drinks is left alone", () => {
    expect(mergeLogDays({ d1: w(["a1", 500]) }, remote, water).changed).toEqual([]);
  });
  it("once merged, the account wins: a stale copy does not bring back a deleted drink", () => {
    const { merged } = mergeLogDays({ d1: w(["a1", 500], ["old", 300]) }, { d1: w(["a1", 500]) }, water, { unionLocal: false });
    expect(merged.d1.ml).toBe(500);
  });
});

describe("F-301: guest meditation and the account's for the same day are both kept", () => {
  it("10 min + 7 min = 17 min", () => {
    const { merged, changed } = mergeLogDays({ d: m(["g", 7]) }, { d: m(["a", 10]) }, mind);
    expect(merged.d.minutes).toBe(17);
    expect(merged.d.logs).toHaveLength(2);
    expect(changed).toEqual(["d"]);
  });
});
