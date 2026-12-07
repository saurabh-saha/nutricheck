import { describe, it, expect } from "vitest";
import { RULES, guidanceFor, guidanceTags, flagsForTags, DISCLAIMER, BIG_DEVIATION } from "../../src/utils/health/rules.js";
import { markerInfo } from "../../src/utils/health/markers.js";
import { TAGS } from "../../src/utils/health/foodTags.js";

// Fake marker at a clearly low / high value for its rule (made-up numbers).
const mk = (key, value, low, high, unit = "u") => ({ key, name: markerInfo(key)?.name || key, value, low, high, unit, flag: "unknown" });
const OUT_OF_RANGE = (rule) => rule.dir === "low" ? mk(rule.marker, 5, 10, 20) : mk(rule.marker, 25, 10, 20);
const IN_RANGE = (rule) => mk(rule.marker, 15, 10, 20);

describe("rule table", () => {
  it("has unique ids, known markers, and only known tags", () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    for (const r of RULES) {
      expect(markerInfo(r.marker), r.id).toBeTruthy();
      for (const t of [...r.focus, ...r.easeOff]) expect(TAGS[t], `${r.id}: ${t}`).toBeTruthy();
    }
  });

  // Each rule has a test: fires out of range in its direction, stays quiet otherwise, and shows the reason.
  describe.each(RULES)("$id", (rule) => {
    it("fires with a Because line when out of range in its direction", () => {
      const g = guidanceFor([OUT_OF_RANGE(rule)]);
      const item = g.items.find((i) => i.rule.id === rule.id);
      expect(item).toBeTruthy();
      expect(item.why).toMatch(/^Because your .+ is (low|high)/);
      expect(item.why).toContain(rule.dir);
      expect(item.focus).toEqual(rule.focus);
      expect(item.easeOff).toEqual(rule.easeOff);
    });
    it("stays quiet inside the range and in the other direction", () => {
      expect(guidanceFor([IN_RANGE(rule)]).items.find((i) => i.rule.id === rule.id)).toBeUndefined();
      const other = rule.dir === "low" ? mk(rule.marker, 25, 10, 20) : mk(rule.marker, 5, 10, 20);
      expect(guidanceFor([other]).items.find((i) => i.rule.id === rule.id)).toBeUndefined();
    });
    it("never names a dose, a drug or a diagnosis", () => {
      const text = [rule.title, rule.note].join(" ");
      expect(text).not.toMatch(/\b\d+\s?(mg|mcg|µg|iu|g)\b/i);
      expect(text).not.toMatch(/tablet|capsule|supplement(s)? (of|with)|prescri|you have (anaemia|anemia|diabetes)|diagnos/i);
    });
  });
});

describe("guidanceFor", () => {
  it("ignores a stale stored flag and trusts the numbers", () => {
    const m = { ...mk("ferritin", 12, 30, 400), flag: "normal" };
    expect(guidanceFor([m]).items).toHaveLength(1);
  });
  it("is empty for normal results or no results", () => {
    expect(guidanceFor([mk("ferritin", 100, 30, 400)]).items).toEqual([]);
    expect(guidanceFor([]).items).toEqual([]);
    expect(guidanceFor(undefined).items).toEqual([]);
  });
  it("includes the number and range in the reason", () => {
    const why = guidanceFor([mk("ferritin", 12, 30, 400, "ng/mL")]).items[0].why;
    expect(why).toBe("Because your ferritin is low (12 ng/mL; usual 30 to 400).");
  });
  it("sends a clearly abnormal result to a doctor, a mildly abnormal one not", () => {
    const far = guidanceFor([mk("ldl", 100 * (1 + BIG_DEVIATION) + 20, null, 100)]);
    expect(far.seeDoctor).toBe(true);
    const near = guidanceFor([mk("ldl", 110, null, 100)]);
    expect(near.seeDoctor).toBe(false);
    expect(near.items).toHaveLength(1);
  });
  it("combines tags across rules", () => {
    const g = guidanceFor([mk("ldl", 160, null, 100), mk("hba1c", 6.5, null, 5.7)]);
    const t = guidanceTags(g);
    expect([...t.focus]).toEqual(expect.arrayContaining(["fibre", "lowGI"]));
    expect([...t.easeOff]).toEqual(expect.arrayContaining(["satFat", "addedSugar"]));
  });
  it("food flags carry the reason", () => {
    const g = guidanceFor([mk("ldl", 160, null, 100)]);
    const f = flagsForTags(["fibre", "satFat", "iron"], g);
    expect(f.helps.map((x) => x.tag)).toEqual(["fibre"]);
    expect(f.hurts[0].why).toMatch(/^Because your LDL cholesterol is high/);
    expect(f.hurts.map((x) => x.tag)).toEqual(["satFat"]);
  });
  it("has a disclaimer that says it is not medical advice", () => {
    expect(DISCLAIMER).toMatch(/not medical advice/i);
    expect(DISCLAIMER).toMatch(/doctor/i);
  });
});
