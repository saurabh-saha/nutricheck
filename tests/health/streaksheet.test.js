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
    expect(COPY.cycle.cadence).toBe("6 months is our default reminder. Many people repeat blood tests every 6 to 12 months, but your doctor decides how often you need them.");
    for (const t of [COPY.cycle.cadence, COPY.cycle.what(12), COPY.cycle.streak(2), COPY.cycle.reset, COPY.cycle.none]) expect(/as per medical advice|recommended by|clinically|guideline/i.test(t), t).toBe(false);
    expect(allCopy().join(" ")).toContain("our default reminder");
  });
  it("tapping the pill opens it; it has the interval choice, the recent cycles, the dates and Add report", () => {
    expect(read("src/components/health/ReportStreakPill.jsx")).toMatch(/onClick=\{onOpen\}/);
    const sheet = read("src/components/health/StreakSheet.jsx");
    expect(sheet).toMatch(/INTERVALS\.map/);
    expect(sheet).toMatch(/role="radiogroup" aria-label="Reminder interval"/);
    expect(sheet).toMatch(/cycleHistory\(/);
    expect(sheet).toMatch(/Last report:/);
    expect(sheet).toMatch(/Next report due/);
    expect(sheet).toMatch(/Add report/);
    expect(sheet).toMatch(/COPY\.cycle\.cadence/);
    const page = read("src/pages/Health.jsx");
    expect(page).toMatch(/<StreakSheet/);
    expect(page).toMatch(/cycleStatus\(dates, today, months\)/);
    expect(page).toMatch(/intervalMonths: n/);
  });
  it("the interval is saved with the person's goals, owner only, and the Home tile follows it", () => {
    const store = read("src/utils/health/store.js");
    expect(store).toMatch(/intervalMonths: cleanInterval\(d\.intervalMonths\)/);
    expect(store).toMatch(/intervalMonths: cleanInterval\(g\.intervalMonths\)/);
    expect(read("src/widgets/HealthWidget.jsx")).toMatch(/cleanInterval\(goals\.saved\.intervalMonths\)/);
  });
});
