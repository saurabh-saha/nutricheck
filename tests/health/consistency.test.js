import { describe, it, expect } from "vitest";
import { consistencyIssues, reconcileRatios, invertedPair, RATIO_TOLERANCE, EXTREME_FACTOR } from "../../src/utils/health/consistency.js";
import { noticeFor, noticesFor, guidanceFor } from "../../src/utils/health/rules.js";
import { parsePaste } from "../../src/utils/health/paste.js";
import { cleanMarker, keyFor, latestMarkers } from "../../src/utils/health/markers.js";

// Made-up numbers: LDL 160 and HDL 40 give LDL/HDL 4.0 and HDL/LDL 0.25.
const mk = (name, value, low, high, unit = "") => cleanMarker({ name, value, low, high, unit });
const ldl = mk("LDL Cholesterol", 160, null, 100, "mg/dL");
const hdl = mk("HDL Cholesterol", 40, 40, null, "mg/dL");
const ratio = mk("LDL/HDL Ratio", 4, 0, 3);
const inverse = mk("HDL/LDL Ratio", 0.25, 0.5, 3);

describe("ratio names", () => {
  it("both directions are known markers, not 'other'", () => {
    expect(keyFor("LDL/HDL Ratio")).toBe("ldl_hdl_ratio");
    expect(keyFor("HDL/LDL Ratio")).toBe("hdl_ldl_ratio");
    expect(keyFor("Chol/HDL Ratio")).toBe("chol_hdl_ratio");
    expect(keyFor("Cholesterol/HDL ratio")).toBe("chol_hdl_ratio");
  });
});

describe("the same ratio twice, inverted", () => {
  it("is detected and the standard LDL/HDL one is kept, with a warning", () => {
    expect(invertedPair([ratio, inverse])).toEqual([ratio, inverse]);
    const r = reconcileRatios([ldl, hdl, inverse, ratio]);
    expect(r.markers.map((m) => m.key)).toEqual(["ldl", "hdl", "ldl_hdl_ratio"]);
    expect(r.warnings[0]).toMatch(/same ratio twice, inverted. Kept LDL\/HDL ratio only/);
  });
  it("is not touched when the two are not inverses, or only one is there", () => {
    const other = mk("HDL/LDL Ratio", 0.9, 0.5, 3);
    expect(invertedPair([ratio, other])).toBeNull();
    expect(reconcileRatios([ratio]).markers).toEqual([ratio]);
    expect(reconcileRatios([ratio]).warnings).toEqual([]);
  });
  it("tolerance boundary", () => {
    expect(RATIO_TOLERANCE).toBe(0.15);
    expect(invertedPair([ratio, mk("HDL/LDL Ratio", 0.28, 0.5, 3)])).not.toBeNull(); // 12% off
    expect(invertedPair([ratio, mk("HDL/LDL Ratio", 0.3, 0.5, 3)])).toBeNull(); // 20% off
  });
  it("a paste with both keeps one and says so", () => {
    const text = JSON.stringify({ date: "2026-01-01", markers: [{ name: "LDL Cholesterol", value: 160, unit: "mg/dL", refHigh: 100 }, { name: "HDL Cholesterol", value: 40, unit: "mg/dL", refLow: 40 }, { name: "HDL/LDL Ratio", value: 0.25, refLow: 0.5, refHigh: 3 }, { name: "LDL/HDL Ratio", value: 4, refLow: 0, refHigh: 3 }] });
    const r = parsePaste(text);
    expect(r.markers.filter((m) => m.key.endsWith("_ratio")).map((m) => m.key)).toEqual(["ldl_hdl_ratio"]);
    expect(r.warnings.some((w) => /same ratio twice, inverted/.test(w))).toBe(true);
  });
});

describe("consistencyIssues", () => {
  it("is quiet for a result that adds up", () => {
    expect(consistencyIssues([ldl, hdl, ratio])).toEqual([[], [], []]);
  });
  it("a ratio that disagrees with the markers it is calculated from", () => {
    const wrong = mk("LDL/HDL Ratio", 9, 0, 3);
    const i = consistencyIssues([ldl, hdl, wrong]);
    expect(i[2][0]).toMatch(/does not match your LDL and HDL \(that would give about 4\)/);
    expect(consistencyIssues([mk("Cholesterol/HDL Ratio", 3, 0, 5), mk("Total Cholesterol", 200, null, 200), hdl])[0][0]).toMatch(/total cholesterol and HDL/);
  });
  it("a ratio with no components to check is not accused of anything", () => {
    expect(consistencyIssues([ratio])).toEqual([[]]);
  });
  it("a printed range that cannot belong to the ratio's direction", () => {
    expect(consistencyIssues([mk("HDL/LDL Ratio", 0.25, 0.5, 3)])[0][0]).toMatch(/does not look like it belongs to this ratio/);
    expect(consistencyIssues([mk("HDL/LDL Ratio", 0.25, 0.2, 1)])).toEqual([[]]);
  });
  it("the range the wrong way round, and absurdly far values", () => {
    expect(consistencyIssues([mk("Iron", 50, 170, 60, "µg/dL")])[0][0]).toMatch(/wrong way round/);
    expect(EXTREME_FACTOR).toBe(50);
    expect(consistencyIssues([mk("Iron", 170 * 50, 60, 170, "µg/dL")])[0]).toEqual([]); // exactly 50x the upper limit is the line
    expect(consistencyIssues([mk("Iron", 170 * 50 + 1, 60, 170, "µg/dL")])[0][0]).toMatch(/far above/);
    expect(consistencyIssues([mk("Iron", 0.5, 60, 170, "µg/dL")])[0][0]).toMatch(/far below/);
  });
});

describe("notices for inconsistent results", () => {
  it("the user's case in made-up numbers: the inverted ratio never raises the red notice", () => {
    // 0.25 against a 0.5 to 3 range is "low", and half the lower limit used to be enough for red.
    const n = noticeFor(inverse);
    expect(n.level).toBe("mention");
    const all = noticesFor([ldl, hdl, ratio, inverse]);
    expect(all.filter((x) => x.level === "severe")).toEqual([]);
    const checks = all.filter((x) => x.level === "check");
    expect(checks.map((x) => x.marker.key).sort()).toEqual(["hdl_ldl_ratio", "ldl_hdl_ratio"]);
    expect(checks[0].text).toMatch(/^Check your /);
    expect(guidanceFor([ldl, hdl, ratio, inverse]).seeDoctor).toBe(false);
  });
  it("a severe-looking value that does not add up is a check, not a red notice", () => {
    const bad = mk("Iron", 170 * 60, 60, 170, "µg/dL"); // absurd, not a real result
    expect(noticeFor(bad, consistencyIssues([bad])[0]).level).toBe("check");
    const severeLdl = mk("LDL Cholesterol", 200, null, 100, "mg/dL");
    expect(noticeFor(severeLdl, []).level).toBe("severe"); // the same marker with nothing wrong stays red
  });
  it("orders severe, then check, then mention", () => {
    const m = [mk("LDL Cholesterol", 160, null, 100, "mg/dL"), inverse, ratio, mk("Triglycerides", 600, null, 150, "mg/dL")];
    expect(noticesFor(m).map((n) => n.level)).toEqual(["severe", "check", "check", "mention"]);
  });
});

describe("editing a value", () => {
  it("latest markers remember which report they came from", () => {
    const l = latestMarkers([{ id: "r1", date: "2026-01-01", markers: [{ key: "ldl", value: 1 }] }]);
    expect(l[0].reportId).toBe("r1");
  });
});
