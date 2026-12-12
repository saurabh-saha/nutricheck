import { describe, it, expect } from "vitest";
import { buildPrompt, parsePaste, unitWarning, SCHEMA, MAX_PASTE_CHARS } from "../../src/utils/health/paste.js";
import { CATALOGUE } from "../../src/utils/health/markers.js";

// All names, numbers and dates here are made up.
const good = {
  date: "2026-03-04", lab: "Fake Labs",
  markers: [
    { name: "Ferritin", value: 9, unit: "ng/mL", refLow: 30, refHigh: 400, flag: "low" },
    { name: "LDL Cholesterol", value: 160, unit: "mg/dL", refLow: null, refHigh: 100, flag: "high" },
  ],
};

describe("buildPrompt", () => {
  const p = buildPrompt();
  it("contains the exact schema and the rules", () => {
    expect(p).toContain(SCHEMA);
    expect(p).toMatch(/ONLY one JSON block/);
    expect(p).toMatch(/not a plain number/);
    expect(p).toMatch(/exactly as printed/);
    expect(p).toMatch(/refLow null and refHigh 5\.7/);
  });
  it("lists every canonical marker name with its unit", () => {
    for (const c of CATALOGUE) expect(p).toContain(`${c.name} (${c.unit})`);
  });
  it("tells the person to remove their details and the assistant not to include them", () => {
    expect(p).toMatch(/removed my name, phone number, address and patient ID/);
  });
});

describe("parsePaste: JSON", () => {
  it("accepts clean JSON and recomputes the flag from the numbers", () => {
    const r = parsePaste(JSON.stringify(good));
    expect(r.errors).toEqual([]);
    expect(r.format).toBe("json");
    expect(r.date).toBe("2026-03-04");
    expect(r.lab).toBe("Fake Labs");
    expect(r.markers.map((m) => [m.key, m.flag])).toEqual([["ferritin", "low"], ["ldl", "high"]]);
  });
  it("accepts fenced JSON with chatter around it", () => {
    const r = parsePaste(`Sure! Here you go:\n\n\`\`\`json\n${JSON.stringify(good, null, 2)}\n\`\`\`\n\nLet me know if you need anything else {not json}.`);
    expect(r.markers).toHaveLength(2);
    expect(r.errors).toEqual([]);
  });
  it("accepts a bare array and low/high or range spellings", () => {
    const r = parsePaste(JSON.stringify([{ name: "Iron", value: 40, unit: "µg/dL", low: 60, high: 170 }, { name: "HbA1c", value: "5.3", unit: "%", range: "< 5.7" }]));
    expect(r.markers.map((m) => [m.key, m.low, m.high])).toEqual([["iron", 60, 170], ["hba1c", null, 5.7]]);
  });
  it("normalises names through the alias table", () => {
    const names = ["SGPT/ALT", "Vitamin B-12", "Glucose Fasting", "Hemoglobin", "Some New Test"];
    const r = parsePaste(JSON.stringify({ markers: names.map((name, i) => ({ name, value: i + 1, unit: "" })) }));
    expect(r.markers.map((m) => m.key)).toEqual(["sgpt", "vitamin_b12", "glucose_fasting", "hemoglobin", "other:some-new-test"]);
  });
  it("lists a result whose number cannot be read and keeps the rest", () => {
    const r = parsePaste(JSON.stringify({ markers: [{ name: "Ferritin", value: "high", unit: "ng/mL" }, { name: "Iron", value: 50, unit: "µg/dL" }, { name: "", value: 3 }] }));
    expect(r.markers.map((m) => m.key)).toEqual(["iron"]);
    expect(r.errors.map((e) => e.message)).toEqual(['Result 1 (Ferritin): could not read a number from "high".', "Result 3: no test name."]);
  });
  it("rejects '<5' style values as not numbers", () => {
    expect(parsePaste(JSON.stringify({ markers: [{ name: "Fake X", value: "<5" }] })).errors[0].message).toMatch(/could not read a number/);
  });
  it("warns about an odd unit but still keeps the result", () => {
    const r = parsePaste(JSON.stringify({ markers: [{ name: "Ferritin", value: 9, unit: "mg/dL" }] }));
    expect(r.markers).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/unit "mg\/dL" is not the usual "ng\/mL"/);
    expect(unitWarning("ferritin", "ug/L")).toBeNull(); // same thing, different spelling
    expect(unitWarning("ferritin", "ng / mL")).toBeNull();
    expect(unitWarning("other:x", "zz")).toBeNull();
  });
  it("keeps the first of a duplicate and says so", () => {
    const r = parsePaste(JSON.stringify({ markers: [{ name: "Ferritin", value: 9, unit: "ng/mL" }, { name: "serum ferritin", value: 11, unit: "ng/mL" }] }));
    expect(r.markers).toHaveLength(1);
    expect(r.markers[0].value).toBe(9);
    expect(r.warnings.some((w) => /listed twice/.test(w))).toBe(true);
  });
  it("warns when the date is missing or bad", () => {
    const r = parsePaste(JSON.stringify({ date: "last week", markers: [{ name: "Iron", value: 1 }] }));
    expect(r.date).toBeNull();
    expect(r.warnings.some((w) => /date/i.test(w))).toBe(true);
  });
  it("says when the JSON has no markers list", () => {
    expect(parsePaste('{"date":"2026-01-01"}').errors[0].message).toMatch(/no "markers" list/);
  });
});

describe("parsePaste: tables and lines", () => {
  it("reads a markdown table with a header", () => {
    const t = `| Test | Result | Unit | Reference |\n|---|---|---|---|\n| Ferritin | 9 | ng/mL | 30 - 400 |\n| LDL Cholesterol | 160 | mg/dL | < 100 |\n| Bad one | n/a | u | 1 - 2 |`;
    const r = parsePaste(t);
    expect(r.format).toBe("table");
    expect(r.markers.map((m) => [m.key, m.value, m.low, m.high, m.flag])).toEqual([["ferritin", 9, 30, 400, "low"], ["ldl", 160, null, 100, "high"]]);
    expect(r.errors.map((e) => e.message)).toEqual(['line 5: could not read a number from "n/a".']);
  });
  it("reads a table without a header by position", () => {
    const r = parsePaste("Iron | 40 | µg/dL | 60 - 170\nTSH | 2.1 | µIU/mL | 0.4 - 4.5");
    expect(r.markers.map((m) => m.key)).toEqual(["iron", "tsh"]);
  });
  it("reads name: value unit (range) lines and reports the ones it cannot", () => {
    const text = "Here are your results:\nFerritin: 9 ng/mL (30 - 400)\nHbA1c - 5.3 % (<5.7)\nHemoglobin 14.3 g/dL 13.0 - 17.0\nVitamin D: low\n\nHave a great day";
    const r = parsePaste(text);
    expect(r.format).toBe("lines");
    expect(r.markers.map((m) => [m.key, m.value, m.unit, m.low, m.high])).toEqual([
      ["ferritin", 9, "ng/mL", 30, 400], ["hba1c", 5.3, "%", null, 5.7], ["hemoglobin", 14.3, "g/dL", 13, 17],
    ]);
    expect(r.errors.map((e) => e.message)).toEqual(['line 5: could not read a number ("Vitamin D: low").']);
  });
});

describe("parsePaste: nothing usable", () => {
  it("asks for something on an empty paste", () => {
    for (const e of ["", "   \n ", null, undefined]) expect(parsePaste(e).errors[0].message).toMatch(/nothing to read/i);
  });
  it("explains that a raw report is only read in the standard format", () => {
    const r = parsePaste("This report covers a full body checkup.\nPlease consult your physician.\nThank you for choosing us.");
    expect(r.markers).toEqual([]);
    expect(r.errors[0].message).toMatch(/standard format/);
  });
  it("copes with broken JSON and huge input", () => {
    expect(parsePaste('{"markers": [{"name": "Iron", "value": 4').markers).toEqual([]);
    expect(() => parsePaste("x".repeat(MAX_PASTE_CHARS * 2))).not.toThrow();
  });
  it("caps the number of results", () => {
    const many = { markers: Array.from({ length: 400 }, (_, i) => ({ name: `Fake test ${i}`, value: i, unit: "" })) };
    const r = parsePaste(JSON.stringify(many));
    expect(r.markers).toHaveLength(150);
    expect(r.warnings.some((w) => /first 150/.test(w))).toBe(true);
  });
});

describe("parsePaste: lines (F-103, F-104)", () => {
  it("keeps a digit that is part of the test name (HbA1c)", () => {
    const r = parsePaste("HbA1c: 5.9 % (4-5.6)\nVitamin B12 450 pg/mL (200-900)");
    expect(r.errors).toEqual([]);
    const a = r.markers.find((m) => /hba1c/i.test(m.name));
    expect([a.value, a.unit, a.low, a.high, a.flag]).toEqual([5.9, "%", 4, 5.6, "high"]);
    expect(r.markers.find((m) => /b12/i.test(m.name)).value).toBe(450);
  });
  it("reads two results on one line", () => {
    const r = parsePaste("Hemoglobin 11.2 g/dL (12-15)  Vitamin D 18 ng/mL (30-100)");
    expect(r.errors).toEqual([]);
    expect(r.markers.map((m) => [m.value, m.unit, m.low, m.high])).toEqual([[11.2, "g/dL", 12, 15], [18, "ng/mL", 30, 100]]);
  });
});

describe("parsePaste: skipped results are shown (F-305)", () => {
  it("warns about each result the assistant listed as skipped", () => {
    const r = parsePaste(JSON.stringify({ date: "2026-03-04", markers: [{ name: "Ferritin", value: 9, unit: "ng/mL" }], skipped: ["Urine protein: Absent"] }));
    expect(r.warnings.join(" ")).toMatch(/Urine protein: Absent/);
  });
  it("a line the on-device reader cannot read as a number is an error, not silence", () => {
    expect(parsePaste("Urine protein: Absent\nCRP: <0.5 mg/L").errors.length).toBe(2);
  });
});
