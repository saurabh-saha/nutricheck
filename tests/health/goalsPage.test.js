/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { goalRows, groupGoals, goalState, goalSummary, nowLine, autoGoalWorthy, barPosition } from "../../src/utils/health/healthGoals.js";

// Made-up results. Two reports, six months apart.
const mk = (key, name, value, low, high, unit = "u") => ({ key, name, value, low, high, unit });
const rep = (date, markers) => ({ date, markers });
const first = [mk("ldl", "LDL cholesterol", 166.6, null, 100, "mg/dL"), mk("ferritin", "Ferritin", 10, 30, 400, "ng/mL"), mk("mpv", "MPV", 14.5, 9.3, 12.1, "fL"), mk("plcr", "P-LCR", 65, 18, 50, "%"), mk("hdl_ldl_ratio", "HDL/LDL ratio", 0.25, 0.5, 3), mk("platelets", "Platelet count", 125, 150, 410), mk("hba1c", "HbA1c", 5.3, null, 5.7, "%"), mk("mystery", "Mystery test", 9, 1, 5)];
const second = [mk("ldl", "LDL cholesterol", 150.2, null, 100, "mg/dL"), mk("ferritin", "Ferritin", 10, 30, 400, "ng/mL"), mk("mpv", "MPV", 14, 9.3, 12.1, "fL"), mk("plcr", "P-LCR", 60, 18, 50, "%"), mk("hdl_ldl_ratio", "HDL/LDL ratio", 0.28, 0.5, 3), mk("platelets", "Platelet count", 130, 150, 410), mk("hba1c", "HbA1c", 5.3, null, 5.7, "%"), mk("mystery", "Mystery test", 9, 1, 5)];
const reports = [rep("2026-01-01", first), rep("2026-07-01", second)];
const latest = second.map((m) => ({ ...m, flag: m.value < (m.low ?? -Infinity) ? "low" : m.value > (m.high ?? Infinity) ? "high" : "normal" }));

describe("goals are set up by themselves", () => {
  const rows = goalRows(reports, latest, {});
  it("every out-of-range result worth working on has a goal with nothing pressed", () => {
    expect(rows.map((r) => r.key).sort()).toEqual(["ferritin", "ldl"]);
    expect(rows.find((r) => r.key === "ldl")).toMatchObject({ goal: 100, edited: false, group: "Cholesterol and lipids" });
    expect(rows.find((r) => r.key === "ferritin")).toMatchObject({ goal: 30, group: "Iron studies" });
  });
  it("blood-count details, derived duplicates, unknown tests and in-range results are skipped", () => {
    for (const k of ["mpv", "plcr", "platelets", "hdl_ldl_ratio", "mystery", "hba1c"]) expect(rows.map((r) => r.key), k).not.toContain(k);
    expect(autoGoalWorthy("mpv")).toBe(false);
    expect(autoGoalWorthy("pdw")).toBe(false);
    expect(autoGoalWorthy("plcr")).toBe(false);
    expect(autoGoalWorthy("ldl_hdl_ratio")).toBe(false);
    expect(autoGoalWorthy("other:something")).toBe(false);
    expect(autoGoalWorthy("urine_ph")).toBe(false);
    expect(autoGoalWorthy("hemoglobin")).toBe(true); // the one blood-count result worth a goal
    for (const k of ["ldl", "hba1c", "vitamin_d", "ferritin", "sgpt", "creatinine", "tsh", "uric_acid", "calcium"]) expect(autoGoalWorthy(k), k).toBe(true);
  });
  it("they can still be added by hand, and a goal the person set earlier stays", () => {
    expect(goalRows(reports, latest, { tracked: ["mpv"] }).map((r) => r.key)).toContain("mpv");
    expect(goalRows(reports, latest, { goals: { platelets: 160 } }).find((r) => r.key === "platelets")).toMatchObject({ goal: 160, edited: true });
  });
  it("editing, resetting and removing", () => {
    expect(goalRows(reports, latest, { goals: { ldl: 130 } }).find((r) => r.key === "ldl")).toMatchObject({ goal: 130, edited: true, defaultGoal: 100 });
    expect(goalRows(reports, latest, { goals: {} }).find((r) => r.key === "ldl")).toMatchObject({ goal: 100, edited: false }); // reset: the key is gone
    expect(goalRows(reports, latest, { removed: ["ldl"] }).map((r) => r.key)).toEqual(["ferritin"]);
    expect(goalRows(reports, latest, { removed: ["ldl"], tracked: ["ldl"] }).map((r) => r.key)).toEqual(["ferritin"]); // removed wins until added again
  });
  it("older saves (only goals, tracked, removed; or nothing) still work", () => {
    expect(goalRows(reports, latest, undefined)).toHaveLength(2);
    expect(goalRows(reports, latest, {})).toHaveLength(2);
    expect(goalRows(reports, latest, { goals: { ldl: 120 }, tracked: [], removed: [] }).find((r) => r.key === "ldl").goal).toBe(120);
    expect(goalRows(reports, latest, { goals: null, tracked: null, removed: null })).toHaveLength(2);
  });
});

describe("direction, state and progress bar", () => {
  const rows = goalRows(reports, latest, {});
  const ldl = rows.find((r) => r.key === "ldl"), fer = rows.find((r) => r.key === "ferritin");
  it("LDL moved toward its goal: improving, 25% of the way; ferritin did not move: same", () => {
    expect(goalState(ldl)).toBe("improving");
    expect(ldl.progress.pct).toBe(25);
    expect(ldl.bar).toEqual({ current: 25, reached: false });
    expect(goalState(fer)).toBe("same");
    expect(nowLine(ldl)).toBe("150.2 now, goal under 100 mg/dL");
    expect(nowLine(fer)).toBe("10 now, goal over 30 ng/mL");
  });
  it("with one report it is 'waiting', not 'no change'; the other way is 'worse'; at the goal is 'reached'", () => {
    const one = goalRows([reports[0]], first.map((m) => ({ ...m, flag: "high" })), {});
    expect(goalState(one.find((r) => r.key === "ldl"))).toBe("waiting");
    const worse = goalRows([rep("2026-01-01", [mk("ldl", "LDL", 120, null, 100)]), rep("2026-07-01", [mk("ldl", "LDL", 140, null, 100)])], [mk("ldl", "LDL", 140, null, 100)], {});
    expect(goalState(worse[0])).toBe("worse");
    expect(worse[0].bar.current).toBe(0); // the bar never goes below the start
    const done = goalRows([rep("2026-01-01", [mk("ldl", "LDL", 150, null, 100)]), rep("2026-07-01", [mk("ldl", "LDL", 90, null, 100)])], [mk("ldl", "LDL", 90, null, 100)], {});
    expect(done).toHaveLength(1); // back in range, it stays as a reached goal instead of vanishing
    expect(goalState(done[0])).toBe("reached");
    expect(barPosition(done[0].progress).current).toBe(100);
  });
  it("a goal above the start (a low result rising) works the other way round", () => {
    const rs = goalRows([rep("2026-01-01", [mk("ferritin", "Ferritin", 10, 30, 400)]), rep("2026-07-01", [mk("ferritin", "Ferritin", 25, 30, 400)])], [mk("ferritin", "Ferritin", 25, 30, 400)], {});
    expect(rs[0].progress).toMatchObject({ dir: "up", pct: 75, trend: "better" });
    expect(goalState(rs[0])).toBe("improving");
  });
});

describe("order and summary", () => {
  it("grouped by area, the furthest from goal first", () => {
    const rs = [mk("ldl", "LDL", 110, null, 100), mk("ferritin", "Ferritin", 10, 30, 400), mk("triglycerides", "Triglycerides", 200, null, 150), mk("vitamin_d", "Vitamin D", 25, 30, 100)];
    const rows = goalRows([rep("2026-01-01", rs)], rs, {});
    const groups = groupGoals(rows);
    expect(groups[0].label).toBe("Iron studies"); // ferritin is 67% short of its edge: the furthest
    expect(groups.find((g) => g.label === "Cholesterol and lipids").rows.map((r) => r.key)).toEqual(["triglycerides", "ldl"]);
    expect(groups.map((g) => g.label)).toEqual(expect.arrayContaining(["Vitamins", "Cholesterol and lipids", "Iron studies"]));
  });
  it("the summary line: counts, how many are moving the right way, the next report; calm with one report; nothing to do when all is in range", () => {
    const rows = goalRows(reports, latest, {});
    expect(goalSummary(rows, "next report due 7 Jan")).toBe("2 goals · 1 moving the right way · next report due 7 Jan");
    const one = goalRows([reports[0]], first.map((m) => ({ ...m, flag: "high" })), {});
    expect(goalSummary(one, "next report due 7 Jul")).toBe("2 goals · waiting for your next report · next report due 7 Jul");
    expect(goalSummary([], "x")).toMatch(/Everything is in range/);
    expect(goalSummary([rows[0]])).toBe("1 goal · 1 moving the right way");
  });
});

describe("the page and the Home tile read the same goals", () => {
  const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
  it("both use goalRows with the one saved goals document", () => {
    expect(read("src/pages/HealthGoals.jsx")).toMatch(/goalRows\(health\.reports, health\.markers, goals\.saved\)/);
    expect(read("src/widgets/HealthWidget.jsx")).toMatch(/goalRows\(h\.reports, h\.markers, goals\.saved\)/);
    expect(read("src/widgets/HealthWidget.jsx")).toMatch(/goalState/);
  });
  it("the page has no per-card inputs until a card is opened, a collapsed Add a goal, and a calm 'waiting' state", () => {
    const src = read("src/pages/HealthGoals.jsx");
    expect(src).toMatch(/\{open && \(\s*<div className="space-y-2 border-t/);
    expect(src).toMatch(/Reset to usual range/);
    expect(src).toMatch(/Remove this goal/);
    expect(src).toMatch(/Add a goal/);
    expect(src).toMatch(/Waiting for next report/);
    expect(src).not.toMatch(/Pick results you would like to move/);
  });
});
