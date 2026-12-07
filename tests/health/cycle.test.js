import { describe, it, expect } from "vitest";
import { addMonths, nextDue, streakOf, cycleStatus, daysBetween, CYCLE_MONTHS, GRACE_DAYS } from "../../src/utils/health/reportCycle.js";
import { seriesFor, defaultGoal, progress, progressText, goalRows } from "../../src/utils/health/healthGoals.js";

describe("6-month cycle dates", () => {
  it("adds months and clamps month ends", () => {
    expect(addMonths("2026-01-15", 6)).toBe("2026-07-15");
    expect(addMonths("2026-08-31", 6)).toBe("2027-02-28");
    expect(addMonths("2027-08-31", 6)).toBe("2028-02-29"); // a leap year
    expect(addMonths("2026-12-31", 6)).toBe("2027-06-30");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2026-07-15", -6)).toBe("2026-01-15");
    expect(addMonths("2026-01-31", 13)).toBe("2027-02-28");
  });
  it("the next report is due 6 months after the last", () => {
    expect(CYCLE_MONTHS).toBe(6);
    expect(nextDue("2026-11-07")).toBe("2027-05-07");
    expect(nextDue("2026-08-31")).toBe("2027-02-28");
  });
  it("counts days between dates across a daylight saving change", () => {
    expect(daysBetween("2026-03-01", "2026-04-01")).toBe(31);
    expect(daysBetween("2026-12-08", "2026-12-08")).toBe(0);
  });
});

describe("the 6-month streak", () => {
  it("no reports is 0; one recent report is 1", () => {
    expect(streakOf([], "2026-12-08")).toBe(0);
    expect(streakOf(["2026-11-07"], "2026-12-08")).toBe(1);
  });
  it("counts consecutive 6-month periods with a report", () => {
    // Periods count back from the latest report (7 Nov 2026): (7 May 2026, 7 Nov 2026], (7 Nov 2025, 7 May 2026], (7 May 2025, 7 Nov 2025]...
    expect(streakOf(["2026-11-07", "2026-05-01"], "2026-12-08")).toBe(2);
    expect(streakOf(["2026-11-07", "2026-05-01", "2025-08-01"], "2026-12-08")).toBe(3);
  });
  it("stops at a gap of a whole period", () => {
    expect(streakOf(["2026-11-07", "2025-06-01"], "2026-12-08")).toBe(1); // nothing in (7 Nov 2025, 7 May 2026], so it stops
  });
  it("two reports in the same period count once; month-end report dates line up", () => {
    expect(streakOf(["2026-11-07", "2026-11-01", "2026-09-10"], "2026-12-08")).toBe(1);
    // Month ends: 28 Feb 2027 minus 6 months is 28 Aug 2026, which is the inclusive end of the previous period.
    expect(streakOf(["2027-02-28", "2026-08-28"], "2027-03-01")).toBe(2);
    expect(streakOf(["2027-02-28", "2026-08-29"], "2027-03-01")).toBe(1); // a day later and it is in the same period
  });
  it("the streak resets once the next report is more than a month overdue", () => {
    const dates = ["2026-11-07", "2026-05-01"];
    expect(GRACE_DAYS).toBe(30);
    expect(streakOf(dates, "2027-05-07")).toBe(2); // exactly due
    expect(streakOf(dates, "2027-06-06")).toBe(2); // 30 days late is still inside the grace
    expect(streakOf(dates, "2027-06-07")).toBe(0); // 31 days late
  });
  it("ignores duplicates and missing dates", () => {
    expect(streakOf(["2026-11-07", "2026-11-07", null, undefined], "2026-12-08")).toBe(1);
  });
});

describe("due state", () => {
  const dates = ["2026-11-07"]; // due 2027-05-07
  it("none, ok, soon, now, overdue with the label", () => {
    expect(cycleStatus([], "2026-12-08")).toMatchObject({ state: "none", label: "No report yet", due: null });
    expect(cycleStatus(dates, "2026-12-08")).toMatchObject({ state: "ok", due: "2027-05-07", label: "due in 21 weeks" });
    expect(cycleStatus(dates, "2027-04-20")).toMatchObject({ state: "soon", days: 17, label: "due in 2 weeks" });
    expect(cycleStatus(dates, "2027-05-01")).toMatchObject({ state: "now", days: 6, label: "due now" });
    expect(cycleStatus(dates, "2027-05-07")).toMatchObject({ state: "now", days: 0 });
    expect(cycleStatus(dates, "2027-05-08")).toMatchObject({ state: "overdue", days: -1, label: "overdue" });
  });
  it("boundaries of the states: 28 days is soon, 29 is ok; 7 days is now, 8 is soon", () => {
    expect(cycleStatus(dates, "2027-04-09").state).toBe("soon"); // 28 days
    expect(cycleStatus(dates, "2027-04-08").state).toBe("ok"); // 29 days
    expect(cycleStatus(dates, "2027-04-30").state).toBe("now"); // 7 days
    expect(cycleStatus(dates, "2027-04-29").state).toBe("soon"); // 8 days
  });
});

// ---- goals: made-up values
const rep = (date, v, high = 100) => ({ date, markers: [{ key: "ldl", name: "LDL cholesterol", value: v, low: null, high, unit: "mg/dL", flag: v > high ? "high" : "normal" }] });
describe("goal progress", () => {
  const reports = [rep("2026-01-01", 166.6), rep("2026-07-01", 150.2)];
  it("the default goal is the edge of the usual range the marker is out of", () => {
    expect(defaultGoal({ value: 160, high: 100 })).toEqual({ goal: 100, dir: "down" });
    expect(defaultGoal({ value: 20, low: 30, high: 400 })).toEqual({ goal: 30, dir: "up" });
    expect(defaultGoal({ value: 50, low: 30, high: 100 })).toBeNull();
    expect(defaultGoal({ value: 5 })).toBeNull();
  });
  it("coming down toward a goal under: 25% of the way, getting better", () => {
    const p = progress(seriesFor(reports, "ldl"), 100);
    expect(p).toMatchObject({ baseline: 166.6, latest: 150.2, dir: "down", pct: 25, trend: "better", reached: false });
    expect(progressText("LDL cholesterol", p, "mg/dL")).toBe("LDL cholesterol 166.6 -> 150.2 mg/dL, goal under 100: 25% of the way.");
  });
  it("going the wrong way is negative and 'worse'", () => {
    const p = progress(seriesFor([rep("2026-01-01", 120), rep("2026-07-01", 140)], "ldl"), 100);
    expect(p).toMatchObject({ pct: -100, trend: "worse" });
    expect(progressText("LDL", p)).toMatch(/moved the other way/);
  });
  it("a goal above the start (a low marker rising) works the other way round", () => {
    const rs = [{ date: "2026-01-01", markers: [{ key: "ferritin", name: "Ferritin", value: 10, low: 30, high: 400, unit: "ng/mL" }] }, { date: "2026-07-01", markers: [{ key: "ferritin", name: "Ferritin", value: 20, low: 30, high: 400, unit: "ng/mL" }] }];
    const p = progress(seriesFor(rs, "ferritin"), 30);
    expect(p).toMatchObject({ dir: "up", pct: 50, trend: "better", reached: false });
    expect(progressText("Ferritin", p, "ng/mL")).toBe("Ferritin 10 -> 20 ng/mL, goal over 30: 50% of the way.");
  });
  it("reaching the goal, one report, and no change", () => {
    const done = progress(seriesFor([rep("2026-01-01", 150), rep("2026-07-01", 95)], "ldl"), 100);
    expect(done).toMatchObject({ reached: true, pct: 110 });
    expect(progressText("LDL", done)).toMatch(/at your goal/);
    const one = progress(seriesFor([rep("2026-01-01", 150)], "ldl"), 100);
    expect(one).toMatchObject({ pct: 0, trend: "same", reports: 1 });
    expect(progressText("LDL", one)).toMatch(/second report/);
    expect(progress(seriesFor([rep("2026-01-01", 150), rep("2026-07-01", 150)], "ldl"), 100).trend).toBe("same");
    expect(progress([], 100)).toBeNull();
  });
  it("tracked rows default to the out-of-range markers and honour edited goals, removals and additions", () => {
    const latest = [{ key: "ldl", name: "LDL cholesterol", value: 150.2, low: null, high: 100, unit: "mg/dL" }, { key: "hdl", name: "HDL", value: 55, low: 40, high: null, unit: "mg/dL" }];
    const rows = goalRows(reports, latest, {});
    expect(rows.map((r) => r.key)).toEqual(["ldl"]);
    expect(goalRows(reports, latest, { goals: { ldl: 130 } })[0]).toMatchObject({ goal: 130, edited: true, defaultGoal: 100 });
    expect(goalRows(reports, latest, { removed: ["ldl"] })).toEqual([]);
    expect(goalRows(reports, latest, { tracked: ["hdl"] }).map((r) => r.key).sort()).toEqual(["hdl", "ldl"]);
    expect(goalRows(reports, latest, { tracked: ["hdl"] }).find((r) => r.key === "hdl").progress).toBeNull(); // in range and no goal chosen yet
  });
});

describe("the reminder interval: 3, 6 or 12 months", () => {
  it("only 3, 6 and 12 are accepted; anything else is the default 6", async () => {
    const { cleanInterval, INTERVALS } = await import("../../src/utils/health/reportCycle.js");
    expect(INTERVALS).toEqual([3, 6, 12]);
    for (const n of [3, 6, 12, "3", "12"]) expect(INTERVALS).toContain(cleanInterval(n));
    for (const bad of [0, 1, 4, 24, -6, null, undefined, "x", NaN]) expect(cleanInterval(bad)).toBe(6);
  });
  it("the due date follows the interval, month-end safe", async () => {
    expect(nextDue("2026-11-30", 3)).toBe("2027-02-28");
    expect(nextDue("2026-11-30", 6)).toBe("2027-05-30");
    expect(nextDue("2026-11-30", 12)).toBe("2027-11-30");
    expect(nextDue("2027-08-31", 6)).toBe("2028-02-29");
    expect(nextDue("2028-02-29", 12)).toBe("2029-02-28"); // a leap day plus a year
    expect(nextDue("2026-11-07", 5)).toBe("2027-05-07"); // an invalid interval falls back to 6
  });
  it("the streak counts periods of the chosen length", () => {
    const dates = ["2026-11-07", "2026-08-01", "2026-05-01"];
    expect(streakOf(dates, "2026-12-08", 3)).toBe(3); // (7 Aug, 7 Nov], (7 May, 7 Aug], (7 Feb, 7 May]
    expect(streakOf(dates, "2026-12-08", 6)).toBe(2); // 7 Nov and 1 Aug share a window, 1 May is in the next
    expect(streakOf(dates, "2026-12-08", 12)).toBe(1);
  });
  it("the due state and the grace follow the interval", () => {
    expect(cycleStatus(["2026-11-07"], "2026-12-08", 3)).toMatchObject({ due: "2027-02-07", state: "ok", months: 3 });
    expect(cycleStatus(["2026-11-07"], "2027-02-01", 3).state).toBe("now");
    expect(cycleStatus(["2026-11-07"], "2027-02-08", 3).state).toBe("overdue");
    expect(cycleStatus(["2026-11-07"], "2027-05-08", 12).state).toBe("ok");
    expect(streakOf(["2026-11-07"], "2027-03-09", 3)).toBe(1); // due 7 Feb; 30 days of grace end on 9 Mar
    expect(streakOf(["2026-11-07"], "2027-03-10", 3)).toBe(0);
    expect(streakOf(["2026-11-07"], "2027-03-10", 12)).toBe(1); // a 12-month interval is not late yet
  });
  it("the recent cycles row: done, missed, and the current one upcoming or overdue", async () => {
    const { cycleHistory } = await import("../../src/utils/health/reportCycle.js");
    const h = cycleHistory(["2026-11-07", "2025-12-01"], "2026-12-08", 6, 4);
    expect(h.map((x) => x.state)).toEqual(["missed", "done", "done", "upcoming"]); // oldest first; 2025-12-01 is in (7 Nov 2025, 7 May 2026]
    expect(h[3]).toMatchObject({ from: "2026-11-07", to: "2027-05-07" });
    expect(cycleHistory(["2026-11-07"], "2027-06-01", 6, 2).map((x) => x.state)).toEqual(["done", "overdue"]); // the latest report's own cycle is done
    expect(cycleHistory([], "2026-12-08")).toEqual([]);
    expect(cycleHistory(["2026-11-07"], "2026-12-08", 3, 3).map((x) => x.state)).toEqual(["missed", "done", "upcoming"]);
  });
});
