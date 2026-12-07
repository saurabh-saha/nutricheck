/* global process */
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { TABS, HEALTH_PATH, LEGACY_HEALTH_PATH, HISTORY_HEALTH_PATH, tabFromUrl, pickTab, rememberTab, rememberedTab, healthTabLink, healthLink, FOOD_FOCUS_ID, DOCTOR_NOTES_ID, OTHER_RESULTS_ID } from "../../src/utils/health/routes.js";
import { allRows, filterRows, groupRows } from "../../src/utils/health/results.js";
import { guidanceFor } from "../../src/utils/health/rules.js";
import { cleanMarker } from "../../src/utils/health/markers.js";

const memory = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

describe("tab routing and deep links", () => {
  it("has three sections in order, under Profile, with the old /health still redirected", () => {
    expect(TABS.map((t) => t.id)).toEqual(["results", "food", "notes"]);
    expect(HEALTH_PATH).toBe("/profile/health");
    expect(LEGACY_HEALTH_PATH).toBe("/health");
    expect(HISTORY_HEALTH_PATH).toBe("/history?type=health");
  });
  it("?tab= opens that tab, and an unknown one is ignored", () => {
    expect(tabFromUrl({ search: "?tab=results" })).toBe("results");
    expect(tabFromUrl({ search: "?tab=nope" })).toBeNull();
    expect(tabFromUrl({ search: "?edit=abc&tab=food" })).toBe("food");
    expect(tabFromUrl({ search: "?tab=notes" })).toBe("notes");
    expect(tabFromUrl({ search: "?tab=doctor" })).toBe("notes"); // the first name of the notes tab still works
  });
  it("the older section anchors open the right tab", () => {
    expect(tabFromUrl({ hash: `#${FOOD_FOCUS_ID}` })).toBe("food");
    expect(tabFromUrl({ hash: `#${DOCTOR_NOTES_ID}` })).toBe("notes");
    expect(tabFromUrl({ hash: `#${OTHER_RESULTS_ID}` })).toBe("notes");
    expect(healthLink(FOOD_FOCUS_ID)).toBe("/profile/health#food-focus");
    expect(healthTabLink("results")).toBe("/profile/health?tab=results");
  });
  it("the URL wins, then the last tab used, then Overview", () => {
    const s = memory();
    expect(pickTab({}, s)).toBe("results");
    rememberTab("notes", s);
    expect(rememberedTab(s)).toBe("notes");
    expect(pickTab({}, s)).toBe("notes");
    expect(pickTab({ search: "?tab=food" }, s)).toBe("food");
    s.setItem("nutricheck-health-tab", "junk");
    expect(pickTab({}, s)).toBe("results");
    s.setItem("nutricheck-health-tab", "overview"); // a tab that no longer exists
    expect(pickTab({}, s)).toBe("results");
  });
  it("an unavailable storage does not break it", () => {
    expect(pickTab({}, { getItem() { throw new Error("no"); } })).toBe("results");
    expect(() => rememberTab("food", { setItem() { throw new Error("no"); } })).not.toThrow();
  });
});

describe("results grouping and filtering", () => {
  const mk = (name, value, low, high, unit) => cleanMarker({ name, value, low, high, unit });
  const markers = [mk("LDL Cholesterol", 160, null, 100, "mg/dL"), mk("HDL Cholesterol", 55, 40, null, "mg/dL"), mk("Ferritin", 20, 30, 400, "ng/mL"), mk("Hemoglobin", 14, 13, 17, "g/dL"), mk("Platelet Count", 125, 150, 410, "10^3/µL"), mk("Mystery Test", 3, 1, 5, "u")];
  const g = guidanceFor(markers);
  const rows = allRows(markers, g.notices);
  it("one row per marker, with in-range ones marked ok and a no-range one marked none", () => {
    expect(rows).toHaveLength(6);
    expect(rows.find((r) => r.key === "hdl").level).toBe("ok");
    expect(rows.find((r) => r.key === "hdl").dir).toBe("in range");
    expect(rows.find((r) => r.key === "ldl").outOfRange).toBe(true);
    const none = allRows([mk("No Range", 4, null, null, "u")], [])[0];
    expect(none).toMatchObject({ level: "none", dir: "", usual: "", outOfRange: false }); // no In/Out status and "No range given"
    expect(rows.find((r) => r.key === "ldl").usual).toBe("up to 100"); // never "… to 100"
    expect(rows.find((r) => r.key === "hdl").usual).toBe("from 40");
    expect(rows.find((r) => r.key === "ferritin").usual).toBe("30 to 400");
  });
  it("filters: out of range, in range, all", () => {
    expect(filterRows(rows, { filter: "out" }).map((r) => r.key).sort()).toEqual(["ferritin", "ldl", "platelets"]);
    expect(filterRows(rows, { filter: "in" }).map((r) => r.key).sort()).toEqual(["hdl", "hemoglobin", "other:mystery-test"]);
    expect(filterRows(rows, {})).toHaveLength(6);
  });
  it("searches by name or panel, ignoring case", () => {
    expect(filterRows(rows, { query: "ldl" }).map((r) => r.key)).toEqual(["ldl"]);
    expect(filterRows(rows, { query: "CHOLESTEROL" }).map((r) => r.key).sort()).toEqual(["hdl", "ldl"]);
    expect(filterRows(rows, { query: "blood count" }).map((r) => r.key).sort()).toEqual(["hemoglobin", "platelets"]);
    expect(filterRows(rows, { query: "zzz" })).toEqual([]);
    expect(filterRows(rows, { query: "ldl", filter: "in" })).toEqual([]);
  });
  it("groups by panel with out-of-range rows ahead of in-range ones; blood-count items are in Results too", () => {
    const groups = groupRows(rows);
    const lipids = groups.find((x) => x.label === "Cholesterol and lipids");
    expect(lipids.rows.map((r) => r.key)).toEqual(["ldl", "hdl"]);
    expect(groups.find((x) => x.label === "Blood count").rows.map((r) => r.key)).toEqual(["platelets", "hemoglobin"]);
    expect(groups.find((x) => x.label === "Other results").rows[0].key).toBe("other:mystery-test");
  });
});

describe("profile status line, sex and the new places", () => {
  it("the Profile row says the last report and how many to mention", async () => {
    const { healthStatus } = await import("../../src/utils/health/summary.js");
    const mk = (name, value, low, high, unit) => cleanMarker({ name, value, low, high, unit });
    const g = guidanceFor([mk("LDL Cholesterol", 160, null, 100, "mg/dL"), mk("Platelet Count", 125, 150, 410, "10^3/µL")]);
    expect(healthStatus([{ date: "2026-12-03" }], g)).toMatch(/^Last report .*\b3\b.*, 2 to mention to your doctor$/);
    expect(healthStatus([{ date: "2026-12-03" }], guidanceFor([]))).toMatch(/nothing to mention/);
    expect(healthStatus([], g)).toMatch(/Add a lab report/);
  });
  it("sex comes from the profile, with the neutral default when there is none", async () => {
    const { personFromProfile } = await import("../../src/hooks/useHealth.js");
    expect(personFromProfile({ sex: "female" }).sex).toBe("female");
    expect(personFromProfile({ sex: "male" }).sex).toBe("male");
    expect(personFromProfile({ sex: "other" }).sex).toBeNull();
    expect(personFromProfile(null).sex).toBeNull();
  });
  it("the Health section no longer has its own sex setting or a person picker", () => {
    for (const f of ["src/pages/Health.jsx", "src/components/health/HealthViews.jsx"]) {
      const src = readFileSync(`${process.cwd()}/${f}`, "utf8");
      expect(src, f).not.toMatch(/Sex \(|saveSex|Add person|Delete .* reports/);
    }
  });
  it("History has a Health entry, and /health redirects", () => {
    const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
    expect(read("src/components/AreaSwitcher.jsx")).toMatch(/value: "health", label: "Health"/);
    expect(read("src/pages/History.jsx")).toMatch(/raw === "health"/);
    expect(read("src/pages/History.jsx")).toMatch(/<HealthHistory/);
    expect(read("src/App.jsx")).toMatch(/Navigate to=\{\{ pathname: HEALTH_PATH, search, hash \}\}/);
  });
});

describe("results groups: real groups, open when something is out of range", () => {
  it("the 45-marker 'Other' bucket is split into real groups; only truly unknown ones stay in Other results", async () => {
    const { allRows, groupRows, groupOpenByDefault } = await import("../../src/utils/health/results.js");
    const mk = (name, value, low, high, unit) => cleanMarker({ name, value, low, high, unit });
    const markers = [
      mk("SGPT/ALT", 30, null, 40, "U/L"), mk("Alkaline Phosphatase", 90, 40, 130, "U/L"), mk("Creatinine", 0.9, 0.6, 1.3, "mg/dL"), mk("TSH", 2, 0.4, 4.5, "µIU/mL"),
      mk("Sodium", 150, 135, 145, "mmol/L"), mk("Ferritin", 20, 30, 400, "ng/mL"), mk("CRP", 1, null, 5, "mg/L"), mk("Cortisol", 12, 6, 20, "µg/dL"),
      mk("Neutrophils", 60, 40, 80, "%"), mk("HbA1c", 5.3, null, 5.7, "%"), mk("Vitamin D", 40, 30, 100, "ng/mL"), mk("Some Unlisted Test", 5, 1, 9, "u"),
    ];
    const groups = groupRows(allRows(markers, []));
    const labels = groups.map((g) => g.label).sort();
    expect(labels).toEqual(["Blood count", "Blood sugar", "Electrolytes and minerals", "Hormones", "Inflammation", "Iron studies", "Kidney", "Liver", "Other results", "Thyroid", "Vitamins"]);
    expect(groups.find((g) => g.label === "Other results").rows).toHaveLength(1);
    // Out-of-range groups open, in-range ones collapsed, Other collapsed; searching opens everything.
    const open = (label, o) => groupOpenByDefault(groups.find((g) => g.label === label), o);
    expect(open("Electrolytes and minerals")).toBe(true); // sodium is high
    expect(open("Iron studies")).toBe(true); // ferritin is low
    expect(open("Liver")).toBe(false);
    expect(open("Thyroid")).toBe(false);
    expect(open("Other results")).toBe(false);
    expect(open("Liver", { searching: true })).toBe(true);
    expect(open("Other results", { searching: true })).toBe(true);
  });
});

describe("Results opens on Out of range", () => {
  const mk = (name, value, low, high, unit) => cleanMarker({ name, value, low, high, unit });
  const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
  it("defaults to out of range, and to all when nothing is out of range", async () => {
    const { allRows, startFilter } = await import("../../src/utils/health/results.js");
    const someOut = allRows([mk("LDL Cholesterol", 160, null, 100, "mg/dL"), mk("HDL Cholesterol", 55, 40, null, "mg/dL")], []);
    const noneOut = allRows([mk("HDL Cholesterol", 55, 40, null, "mg/dL"), mk("Hemoglobin", 14, 13, 17, "g/dL")], []);
    expect(startFilter(someOut, null)).toBe("out");
    expect(startFilter(noneOut, null)).toBe("all");
    expect(startFilter([], null)).toBe("all");
    expect(startFilter(noneOut, "out")).toBe("all"); // a remembered "out" cannot apply when nothing is out of range
  });
  it("keeps the last filter chosen this session, ignoring junk", async () => {
    const { allRows, startFilter, rememberFilter, rememberedFilter } = await import("../../src/utils/health/results.js");
    const rows = allRows([mk("LDL Cholesterol", 160, null, 100, "mg/dL")], []);
    const s = mem();
    expect(rememberedFilter(s)).toBeNull();
    rememberFilter("in", s);
    expect(startFilter(rows, rememberedFilter(s))).toBe("in");
    rememberFilter("all", s);
    expect(startFilter(rows, rememberedFilter(s))).toBe("all");
    rememberFilter("nonsense", s);
    expect(rememberedFilter(s)).toBe("all"); // the junk was not stored
    s.setItem("nutricheck-health-filter", "junk");
    expect(rememberedFilter(s)).toBeNull();
    expect(() => rememberFilter("out", { setItem() { throw new Error("no"); } })).not.toThrow();
    expect(rememberedFilter({ getItem() { throw new Error("no"); } })).toBeNull();
  });
  it("shows the hint while out of range is the filter, with the count, and search still works across it", async () => {
    const { allRows, filterRows, filterHint } = await import("../../src/utils/health/results.js");
    const rows = allRows([mk("LDL Cholesterol", 160, null, 100, "mg/dL"), mk("Ferritin", 10, 30, 400, "ng/mL"), mk("HDL Cholesterol", 55, 40, null, "mg/dL")], []);
    expect(filterHint(rows, "out")).toEqual({ text: "Showing out of range (2).", action: "Show all" });
    expect(filterHint(rows, "all")).toBeNull();
    expect(filterRows(rows, { filter: "out", query: "chol" }).map((r) => r.key)).toEqual(["ldl"]); // HDL is in range, so search stays inside the filter
    expect(filterRows(rows, { filter: "out", query: "ferr" }).map((r) => r.key)).toEqual(["ferritin"]);
  });
  it("the page wires it up: the default, the hint, the 'everything is in range' line and the deep links", () => {
    const src = readFileSync(`${process.cwd()}/src/components/health/HealthViews.jsx`, "utf8");
    expect(src).toMatch(/startFilter\(rows, chosen\)/);
    expect(src).toMatch(/Everything is in range/);
    expect(src).toMatch(/filterHint\(rows, filter\)/);
    expect(tabFromUrl({ search: "?tab=results" })).toBe("results");
    expect(tabFromUrl({ search: "?tab=food" })).toBe("food");
    expect(tabFromUrl({ search: "?tab=notes" })).toBe("notes");
  });
});
