import { describe, it, expect } from "vitest";
import { RULES, guidanceFor, guidanceTags, flagsForTags, DISCLAIMER, noticeFor, noticesFor } from "../../src/utils/health/rules.js";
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

describe("one card per food focus", () => {
  const chol = [mk("ldl", 160, null, 100, "mg/dL"), mk("total_cholesterol", 250, null, 200, "mg/dL"), mk("non_hdl", 180, null, 130, "mg/dL")];
  it("merges LDL, total and non-HDL cholesterol into one card with three reasons and the advice once", () => {
    const g = guidanceFor(chol);
    expect(g.items).toHaveLength(3);
    expect(g.cards).toHaveLength(1);
    const c = g.cards[0];
    expect(c.title).toBe("More fibre, less saturated fat");
    expect(c.reasons.map((r) => r.why)).toEqual([
      "Because your LDL cholesterol is high (160 mg/dL; usual up to 100).",
      "Because your total cholesterol is high (250 mg/dL; usual up to 200).",
      "Because your non-HDL cholesterol is high (180 mg/dL; usual up to 130).",
    ]);
    expect(c.notes).toHaveLength(1); // the same advice is not repeated
  });
  it("merges every pair of markers that share a title and focus, and keeps different focus apart", () => {
    const g = guidanceFor([mk("hba1c", 6.5, null, 5.7, "%"), mk("glucose_fasting", 130, null, 100, "mg/dL"), mk("ferritin", 10, 30, 400), mk("iron", 20, 60, 170), mk("hemoglobin", 10, 13, 17), mk("sgpt", 90, null, 40), mk("sgot", 80, null, 40)]);
    expect(g.cards.map((c) => [c.title, c.reasons.length])).toEqual([
      ["Iron-rich foods", 2], ["Iron, folate and B12 foods", 1], ["Lower glycaemic load", 2], ["Lighter on fried and sugary food", 2],
    ]);
  });
  it("a single marker is a card of one, and a normal result makes none", () => {
    expect(guidanceFor([mk("ldl", 160, null, 100)]).cards).toHaveLength(1);
    expect(guidanceFor([mk("ldl", 90, null, 100)]).cards).toEqual([]);
  });
  it("every rule that shares a title also shares its tags (so merging never mixes advice)", () => {
    const byTitle = {};
    for (const r of RULES) (byTitle[r.title] ||= []).push(r);
    for (const [title, rules] of Object.entries(byTitle)) for (const r of rules) { expect([r.focus, r.easeOff], title).toEqual([rules[0].focus, rules[0].easeOff]); }
  });
});

describe("notices name the marker and only the severe ones are red", () => {
  it("names the marker with its numbers", () => {
    const n = noticeFor(mk("ldl", 200, null, 100, "mg/dL"));
    expect(n.level).toBe("severe");
    expect(n.text).toBe("Your LDL cholesterol is well outside the usual range (200 mg/dL; usual up to 100). Please talk to a doctor soon; food alone is not the answer.");
  });
  it("a moderate miss gets the gentle note, not the red one", () => {
    const n = noticeFor(mk("ldl", 160, null, 100, "mg/dL"));
    expect(n.level).toBe("mention");
    expect(n.text).toMatch(/Worth mentioning to your doctor at your next visit/);
    expect(n.text).not.toMatch(/soon|well outside/);
  });
  it("a slight miss and a normal value get nothing", () => {
    expect(noticeFor(mk("ldl", 105, null, 100, "mg/dL"))).toBeNull();
    expect(noticeFor(mk("ldl", 80, null, 100, "mg/dL"))).toBeNull();
  });
  it("guidance carries the notices, severe first, and seeDoctor only for a severe one", () => {
    const g = guidanceFor([mk("ldl", 160, null, 100, "mg/dL"), mk("triglycerides", 600, null, 150, "mg/dL")]);
    expect(g.notices.map((n) => [n.marker.key, n.level])).toEqual([["triglycerides", "severe"], ["ldl", "mention"]]);
    expect(g.seeDoctor).toBe(true);
    expect(guidanceFor([mk("ldl", 160, null, 100, "mg/dL")]).seeDoctor).toBe(false);
  });
  it("notices cover markers that have no food rule", () => {
    expect(noticesFor([mk("platelets", 30, 150, 410, "10^3/µL")])[0].level).toBe("severe");
  });
});
