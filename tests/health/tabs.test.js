import { describe, it, expect } from "vitest";
import { TABS, tabFromUrl, pickTab, rememberTab, rememberedTab, healthTabLink, healthLink, FOOD_FOCUS_ID, DOCTOR_NOTES_ID, OTHER_RESULTS_ID } from "../../src/utils/health/routes.js";
import { allRows, filterRows, groupRows } from "../../src/utils/health/results.js";
import { guidanceFor } from "../../src/utils/health/rules.js";
import { cleanMarker } from "../../src/utils/health/markers.js";

const memory = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

describe("tab routing and deep links", () => {
  it("has the five sections in order", () => {
    expect(TABS.map((t) => t.id)).toEqual(["overview", "results", "food", "doctor", "reports"]);
  });
  it("?tab= opens that tab, and an unknown one is ignored", () => {
    expect(tabFromUrl({ search: "?tab=results" })).toBe("results");
    expect(tabFromUrl({ search: "?tab=nope" })).toBeNull();
    expect(tabFromUrl({ search: "?edit=abc&tab=food" })).toBe("food");
  });
  it("the older section anchors open the right tab", () => {
    expect(tabFromUrl({ hash: `#${FOOD_FOCUS_ID}` })).toBe("food");
    expect(tabFromUrl({ hash: `#${DOCTOR_NOTES_ID}` })).toBe("doctor");
    expect(tabFromUrl({ hash: `#${OTHER_RESULTS_ID}` })).toBe("doctor");
    expect(healthLink(FOOD_FOCUS_ID)).toBe("/health#food-focus");
    expect(healthTabLink("results")).toBe("/health?tab=results");
  });
  it("the URL wins, then the last tab used, then Overview", () => {
    const s = memory();
    expect(pickTab({}, s)).toBe("overview");
    rememberTab("reports", s);
    expect(rememberedTab(s)).toBe("reports");
    expect(pickTab({}, s)).toBe("reports");
    expect(pickTab({ search: "?tab=food" }, s)).toBe("food");
    s.setItem("nutricheck-health-tab", "junk");
    expect(pickTab({}, s)).toBe("overview");
  });
  it("an unavailable storage does not break it", () => {
    expect(pickTab({}, { getItem() { throw new Error("no"); } })).toBe("overview");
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
    expect(allRows([mk("No Range", 4, null, null, "u")], [])[0].level).toBe("none");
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
