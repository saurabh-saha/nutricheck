/* global process */
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { HEALTH_PATH, HEALTH_GOALS_PATH, LEGACY_HEALTH_PATH, FOOD_GOALS_PATH, FOOD_PATH, HISTORY_HEALTH_PATH, foodLink, legacyTarget } from "../../src/utils/health/routes.js";
import { allRows, filterRows, groupRows } from "../../src/utils/health/results.js";
import { guidanceFor } from "../../src/utils/health/rules.js";
import { cleanMarker } from "../../src/utils/health/markers.js";

const _memory = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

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

describe("where things are now", () => {
  const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
  it("Health is its own area at /health; goals under it; the old /profile/health still works", () => {
    expect(HEALTH_PATH).toBe("/health");
    expect(HEALTH_GOALS_PATH).toBe("/health/goals");
    expect(LEGACY_HEALTH_PATH).toBe("/profile/health");
    expect(HISTORY_HEALTH_PATH).toBe("/history?filter=health");
    expect(FOOD_PATH).toBe("/nutrition/food");
    expect(foodLink()).toBe(FOOD_PATH);
    expect(FOOD_GOALS_PATH).toBe("/nutrition/goals");
  });
  it("old links redirect: food focus to the Food page, results, notes and edit links to Health", () => {
    expect(legacyTarget({ search: "?tab=food" })).toEqual({ pathname: FOOD_PATH, search: "", hash: "" });
    expect(legacyTarget({ hash: "#food-focus" })).toMatchObject({ pathname: FOOD_PATH });
    for (const q of ["", "?tab=results", "?tab=notes", "?tab=doctor"]) expect(legacyTarget({ search: q })).toEqual({ pathname: HEALTH_PATH, search: "", hash: "" });
    expect(legacyTarget({ search: "?edit=abc123" })).toEqual({ pathname: HEALTH_PATH, search: "?edit=abc123", hash: "" });
    expect(legacyTarget({ hash: "#doctor-notes" }).pathname).toBe(HEALTH_PATH);
    expect(legacyTarget()).toMatchObject({ pathname: HEALTH_PATH });
  });
  it("the app routes them and the tab bar has a sixth item", () => {
    const app = read("src/App.jsx");
    expect(app).toMatch(/<Route path=\{ROUTES\.health\} element=\{<Health \/>\}/);
    expect(app).toMatch(/<Route path=\{ROUTES\.healthGoals\} element=\{<HealthGoals \/>\}/);
    expect(app).toMatch(/<Route path=\{ROUTES\.food\} element=\{<Food \/>\}/);
    expect(app).toMatch(/from === "\/profile\/health" \? <LegacyHealth \/>/);
    expect(app).toMatch(/Navigate to=\{legacyHealthTarget\(\{ search, hash \}\)\}/);
    const nav = read("src/components/BottomNav.jsx");
    expect((nav.match(/label: "/g) || []).length).toBe(6);
    expect(nav).toMatch(/label: "Health", icon: HeartPulse/);
    expect(nav).toMatch(/text-\[10px\]/); // smaller labels on the narrowest phones so six fit
  });
  it("History has a Health entry", () => {
    expect(read("src/components/AreaSwitcher.jsx")).toMatch(/value: "health", label: "Health"/);
    expect(read("src/pages/History.jsx")).toMatch(/filter === "health"/);
  });
  it("Health is results only: no food focus, no doctor notes tab, no supplements, no sex or person controls", () => {
    const src = read("src/pages/Health.jsx");
    expect(src).not.toMatch(/FoodTab|DoctorTab|MySupplements|<FoodFocus|Delete all|Sex \(|Add person/);
    expect(src).toMatch(/ResultsTab/);
    expect(src).toMatch(/DoctorQuestions/);
    expect(src).toMatch(/SevereLines/);
  });
  it("Food is its own page under Your goals: food focus, supplements, doctor questions, a link to the results; no tab on Goals", () => {
    const food = read("src/pages/Food.jsx");
    expect(food).toMatch(/<FoodTab/);
    expect(food).toMatch(/<MySupplements/);
    expect(food).not.toMatch(/DoctorQuestions/); // the questions live on the Health page
    expect(food).toMatch(/<SupplementNotes/); // one shared disclaimer at the bottom
    expect(food).toMatch(/See your lab results/);
    expect(food).toMatch(/Your goals/);
    expect(food).not.toMatch(/MicroTargets|TargetsCard/); // the vitamin and mineral targets are on Goals, not here
    const goals = read("src/pages/ProfileNutrition.jsx");
    expect(goals).not.toMatch(/role="tablist"|<FoodTab|<MySupplements/);
    expect(goals).toMatch(/<Navigate to=\{FOOD_PATH\} replace \/>/); // the old ?tab=food
    expect(read("src/App.jsx")).toMatch(/<Route path=\{ROUTES\.food\} element=\{<Food \/>\}/);
  });
  it("Your goals lists Goals, Food, Health, Workout plan in that order", () => {
    const p = read("src/pages/Profile.jsx");
    const at = (t) => p.indexOf(t);
    expect(at('Link to={ROUTES.nutritionGoals}')).toBeLessThan(at("to={FOOD_PATH}"));
    expect(at("to={FOOD_PATH}")).toBeLessThan(at("to={HEALTH_PATH}"));
    expect(at("to={HEALTH_PATH}")).toBeLessThan(at('to={ROUTES.bodyGoals}'));
    expect(p).toMatch(/Foods for your goals/);
    expect(p).toMatch(/food tip\$\{.*\} from your lab report/);
  });
  it("Nutrition's pill row has a Food pill instead of Health", () => {
    const nut = read("src/pages/NutritionTracker.jsx");
    expect(nut).toMatch(/foodTo=\{.*foodLink\(\)/);
    expect(nut).not.toMatch(/healthTo/);
    expect(read("src/components/AreaMeta.jsx")).toMatch(/Food<\/Link>/);
  });
  it("the Profile row says the last report and how many are out of range", async () => {
    const { healthStatus } = await import("../../src/utils/health/summary.js");
    const mk = (name, value, low, high, unit) => cleanMarker({ name, value, low, high, unit });
    const markers = [mk("LDL Cholesterol", 160, null, 100, "mg/dL"), mk("Platelet Count", 125, 150, 410, "10^3/µL"), mk("HDL", 55, 40, null, "mg/dL")];
    expect(healthStatus([{ date: "2026-11-07" }], markers)).toMatch(/^Last report .*\b7\b.*, 2 out of range$/);
    expect(healthStatus([{ date: "2026-11-07" }], [])).toMatch(/, 0 out of range$/);
    expect(healthStatus([], markers)).toMatch(/Add a lab report/);
  });
  it("sex comes from the profile, with the neutral default when there is none", async () => {
    const { personFromProfile } = await import("../../src/hooks/useHealth.js");
    expect(personFromProfile({ sex: "female" }).sex).toBe("female");
    expect(personFromProfile({ sex: "other" }).sex).toBeNull();
    expect(personFromProfile(null).sex).toBeNull();
  });
});

describe("results groups: real groups, all collapsed by default", () => {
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
    // Every group is collapsed on load; a search with text opens the matching ones.
    const open = (label, o) => groupOpenByDefault(groups.find((g) => g.label === label), o);
    expect(open("Electrolytes and minerals")).toBe(false); // sodium is high, still collapsed
    expect(open("Iron studies")).toBe(false); // ferritin is low, still collapsed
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
    expect(legacyTarget({ search: "?tab=results" }).pathname).toBe(HEALTH_PATH);
    expect(legacyTarget({ search: "?tab=food" }).pathname).toBe(FOOD_PATH);
  });
});

describe("results groups: Expand all / Collapse all", () => {
  it("the list has the toggle, starts collapsed and opens only on a tap or while searching", () => {
    const src = readFileSync(`${process.cwd()}/src/components/health/HealthViews.jsx`, "utf8");
    expect(src).toMatch(/Collapse all/);
    expect(src).toMatch(/Expand all/);
    expect(src).toMatch(/const searching = query\.trim\(\) !== ""/);
    expect(src).not.toMatch(/filter === "out"\s*;/);
  });
});
