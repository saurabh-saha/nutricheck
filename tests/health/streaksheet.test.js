/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { COPY, allCopy } from "../../src/utils/health/copy.js";

const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");

describe("the streak sheet", () => {
  it("says it in plain words: the streak, what counts, the cadence, and nothing clinical", () => {
    expect(COPY.cycle.streak(1)).toBe("1 report cycle in a row");
    expect(COPY.cycle.streak(3)).toBe("3 report cycles in a row");
    expect(COPY.cycle.what(6)).toBe("A cycle is 6 months. Add a lab report in each one to keep the streak.");
    expect(COPY.cycle.what(3)).toMatch(/A cycle is 3 months/);
    expect(COPY.cycle.cadence).toBe("6 months is our default. Your doctor decides how often you need tests.");
    for (const t of [COPY.cycle.cadence, COPY.cycle.what(12), COPY.cycle.streak(2), COPY.cycle.none]) expect(/as per medical advice|recommended by|clinically|guideline/i.test(t), t).toBe(false);
    expect(allCopy().join(" ")).toContain("is our default");
  });
  it("tapping the pill opens it; it is read-only: the dates, a link to Goals and Add report", () => {
    expect(read("src/components/health/ReportStreakPill.jsx")).toMatch(/onClick=\{onOpen\}/);
    const sheet = read("src/components/health/StreakSheet.jsx");
    expect(sheet).not.toMatch(/INTERVALS|radiogroup|onMonths/);
    expect(sheet).toMatch(/COPY\.cycle\.change/);
    expect(sheet).toMatch(/HEALTH_GOALS_PATH/);
    expect(sheet).not.toMatch(/cycleHistory|Recent cycles/);
    expect(sheet).toMatch(/"Last report"/);
    expect(sheet).toMatch(/Next report due/);
    expect(sheet).toMatch(/Add report/);
    const page = read("src/pages/Health.jsx");
    expect(page).toMatch(/<StreakSheet/);
    expect(page).toMatch(/cycleStatus\(dates, today, months\)/);
    expect(page).not.toMatch(/intervalMonths: n/);
    const goals = read("src/pages/HealthGoals.jsx");
    expect(goals).toMatch(/<ReminderCard/);
    expect(goals).toMatch(/role="radiogroup" aria-label="Reminder interval"/);
    expect(goals).toMatch(/INTERVALS\.map/);
    expect(goals).toMatch(/intervalMonths: n/);
    expect(goals).toMatch(/COPY\.cycle\.cadence/);
  });
  it("the interval is saved with the person's goals, owner only", () => {
    const store = read("src/utils/health/store.js");
    expect(store).toMatch(/intervalMonths: cleanInterval\(d\.intervalMonths\)/);
    expect(store).toMatch(/intervalMonths: cleanInterval\(g\.intervalMonths\)/);
    expect(read("src/widgets/registry.js")).not.toMatch(/Health/);
  });
});
