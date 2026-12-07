import { describe, it, expect } from "vitest";
import { parseRange, flagOf, keyFor, cleanMarker, sanitizeExtraction, trendOf, latestMarkers, deviation, withFlag, MAX_MARKERS } from "../../src/utils/health/markers.js";

// All numbers here are made up.
describe("parseRange", () => {
  it("reads a span, an upper limit and a lower limit", () => {
    expect(parseRange("13.0 - 17.0")).toEqual({ low: 13, high: 17 });
    expect(parseRange("40-80")).toEqual({ low: 40, high: 80 });
    expect(parseRange("< 5.7")).toEqual({ low: null, high: 5.7 });
    expect(parseRange(">13")).toEqual({ low: 13, high: null });
    expect(parseRange("1,000 – 2,000")).toEqual({ low: 1000, high: 2000 });
  });
  it("gives no range for text", () => {
    expect(parseRange("Absent")).toEqual({ low: null, high: null });
    expect(parseRange(undefined)).toEqual({ low: null, high: null });
  });
});

describe("flagOf", () => {
  it("compares against the range", () => {
    expect(flagOf(9, 12, 16)).toBe("low");
    expect(flagOf(14, 12, 16)).toBe("normal");
    expect(flagOf(20, 12, 16)).toBe("high");
    expect(flagOf(12, 12, 16)).toBe("normal");
    expect(flagOf(6, null, 5.7)).toBe("high");
  });
  it("is unknown without a range or a number", () => {
    expect(flagOf(5, null, null)).toBe("unknown");
    expect(flagOf(NaN, 1, 2)).toBe("unknown");
  });
});

describe("keyFor", () => {
  it("maps lab spellings to the catalogue", () => {
    expect(keyFor("Glycosylated Hemoglobin (HbA1c)")).toBe("hba1c");
    expect(keyFor("Totally Unlisted Test")).toBe("other:totally-unlisted-test"); // unknown spelling stays other
    expect(keyFor("HbA1c")).toBe("hba1c");
    expect(keyFor("LDL Cholesterol")).toBe("ldl");
    expect(keyFor("SGPT/ALT")).toBe("sgpt");
    expect(keyFor("Vitamin B-12")).toBe("vitamin_b12");
    expect(keyFor("Hemoglobin")).toBe("hemoglobin");
    expect(keyFor("Mystery marker")).toBe("other:mystery-marker");
  });
});

describe("cleanMarker", () => {
  it("keeps a good marker and recomputes the flag from the numbers", () => {
    const c = cleanMarker({ name: "Ferritin", value: "12", unit: "ng/mL", low: 30, high: 400, flag: "normal" });
    expect(c).toEqual({ key: "ferritin", name: "Ferritin", value: 12, unit: "ng/mL", low: 30, high: 400, flag: "low" });
  });
  it("reads a printed range string when low and high are missing", () => {
    expect(cleanMarker({ name: "Fake X", value: 3, range: "< 5" }).high).toBe(5);
  });
  it("drops text-only or nameless results", () => {
    expect(cleanMarker({ name: "Colour", value: "Pale yellow" })).toBeNull();
    expect(cleanMarker({ name: "", value: 3 })).toBeNull();
    expect(cleanMarker(null)).toBeNull();
    expect(cleanMarker({ name: "X", value: "<0.5" })).toBeNull();
  });
  it("strips markup and control characters from names", () => {
    expect(cleanMarker({ name: "<b>Iron</b>\n", value: 50 }).key).toBe("iron");
  });
  it("withFlag follows an edit", () => {
    expect(withFlag({ value: 20, low: 1, high: 10 }).flag).toBe("high");
  });
});

describe("sanitizeExtraction (scripted fake model output)", () => {
  const fake = {
    reportDate: "2026-01-15", lab: "Fake Labs", patientName: "Not Kept", barcode: "000",
    markers: [
      { name: "Haemoglobin", value: 10.1, unit: "g/dL", low: 13, high: 17, flag: "L" },
      { name: "LDL Cholesterol", value: 160, unit: "mg/dL", low: null, high: 100 },
      { name: "LDL cholesterol", value: 161, unit: "mg/dL", low: null, high: 100 }, // duplicate
      { name: "Urine colour", value: "Pale" },
    ],
  };
  it("returns clean markers, a date and the lab, and nothing about the patient", () => {
    const r = sanitizeExtraction(fake);
    expect(r.date).toBe("2026-01-15");
    expect(r.lab).toBe("Fake Labs");
    expect(r.markers.map((m) => [m.key, m.flag])).toEqual([["hemoglobin", "low"], ["ldl", "high"]]);
    expect(JSON.stringify(r)).not.toContain("Not Kept");
  });
  it("accepts a JSON string and a bare array", () => {
    expect(sanitizeExtraction(JSON.stringify(fake)).markers).toHaveLength(2);
    expect(sanitizeExtraction([{ name: "Iron", value: 40 }]).markers).toHaveLength(1);
  });
  it("rejects junk", () => {
    expect(sanitizeExtraction("not json")).toBeNull();
    expect(sanitizeExtraction({ markers: [] })).toBeNull();
    expect(sanitizeExtraction({ foo: 1 })).toBeNull();
    expect(sanitizeExtraction(null)).toBeNull();
  });
  it("ignores a bad date and caps the list", () => {
    expect(sanitizeExtraction({ reportDate: "yesterday", markers: [{ name: "Iron", value: 1 }] }).date).toBeNull();
    const many = { markers: Array.from({ length: 400 }, (_, i) => ({ name: `Fake test ${i}`, value: i })) };
    expect(sanitizeExtraction(many).markers).toHaveLength(MAX_MARKERS);
  });
});

describe("trends", () => {
  const reports = [
    { date: "2026-03-01", markers: [{ key: "ferritin", value: 20, flag: "low" }] },
    { date: "2026-01-01", markers: [{ key: "ferritin", value: 10, flag: "low" }, { key: "iron", value: 50, flag: "normal" }] },
  ];
  it("orders by date and reports the change", () => {
    const t = trendOf(reports, "ferritin");
    expect(t.points.map((p) => p.value)).toEqual([10, 20]);
    expect(t.change).toBe(10);
    expect(t.direction).toBe("up");
  });
  it("has no change with one point or none", () => {
    expect(trendOf(reports, "iron").direction).toBeNull();
    expect(trendOf([], "iron").points).toEqual([]);
  });
  it("latestMarkers takes the newest value of each marker", () => {
    const l = latestMarkers(reports);
    expect(l.find((m) => m.key === "ferritin").value).toBe(20);
    expect(l.find((m) => m.key === "iron").value).toBe(50);
  });
  it("deviation is how far past the limit", () => {
    expect(deviation({ value: 7.5, low: 10, high: 20 })).toBeCloseTo(0.25);
    expect(deviation({ value: 15, low: 10, high: 20 })).toBe(0);
  });
});
