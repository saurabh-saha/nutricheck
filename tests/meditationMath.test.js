import { describe, it, expect } from "vitest";
import {
  meditationGoalOf, fmtMinutes, meditationPct, normalizeDay, addLog, removeLog, editLog, goalMet, streakOf, lastDays, isFutureDay, dayTitle, DEFAULT_MEDITATION_GOAL,
} from "../src/utils/meditationMath.js";
import { mergeDays } from "../src/utils/meditation.js";

const day = (...mins) => mins.reduce((d, m, i) => addLog(d, m, 1000 + i, `s${i}`), undefined);

describe("meditation goal and formatting", () => {
  it("defaults to 10 and stays within 5 to 60", () => {
    expect(meditationGoalOf(null)).toBe(DEFAULT_MEDITATION_GOAL);
    expect(meditationGoalOf("abc")).toBe(10);
    expect(meditationGoalOf(2)).toBe(5);
    expect(meditationGoalOf(500)).toBe(60);
    expect(meditationGoalOf(25.4)).toBe(25);
  });
  it("formats minutes and the share of the goal", () => {
    expect(fmtMinutes(10)).toBe("10 min");
    expect(fmtMinutes(65)).toBe("1 h 5 min");
    expect(fmtMinutes(120)).toBe("2 h");
    expect(meditationPct(5, 10)).toBe(50);
    expect(meditationPct(30, 10)).toBe(100);
    expect(meditationPct(5, 0)).toBe(0);
  });
});

describe("a day of sessions", () => {
  it("totals the sessions", () => {
    expect(day(5, 10).minutes).toBe(15);
    expect(day(5, 10).logs.map((l) => l.id)).toEqual(["s0", "s1"]);
  });
  it("ignores empty or invalid additions", () => {
    expect(addLog(day(5), 0).minutes).toBe(5);
    expect(addLog(undefined, -3).minutes).toBe(0);
  });
  it("edits and removes a session, and 0 removes it", () => {
    const d = day(5, 10);
    expect(editLog(d, "s0", 20).minutes).toBe(30);
    expect(editLog(d, "s0", 0).logs).toHaveLength(1);
    expect(removeLog(d, "s1").minutes).toBe(5);
  });
  it("reads a plain number or junk as a day", () => {
    expect(normalizeDay(12).minutes).toBe(12);
    expect(normalizeDay(null).logs).toEqual([]);
    expect(normalizeDay({ logs: [{ minutes: 0 }, { minutes: 7 }] }).minutes).toBe(7);
  });
  it("knows when the goal is met", () => {
    expect(goalMet(day(10), 10)).toBe(true);
    expect(goalMet(day(5, 4), 10)).toBe(false);
    expect(goalMet(undefined, 10)).toBe(false);
  });
});

describe("streaks and the week strip", () => {
  const days = { "2026-12-03": day(10), "2026-12-02": day(12), "2026-12-01": day(10), "2026-11-29": day(30) };
  it("counts days in a row up to today", () => {
    expect(streakOf(days, 10, "2026-12-03")).toBe(3);
  });
  it("keeps the streak while today isn't done yet", () => {
    expect(streakOf(days, 10, "2026-12-04")).toBe(3);
    expect(streakOf(days, 10, "2026-12-05")).toBe(0);
  });
  it("is 0 with no days, and breaks on a short day", () => {
    expect(streakOf({}, 10, "2026-12-03")).toBe(0);
    expect(streakOf({ ...days, "2026-12-02": day(4) }, 10, "2026-12-03")).toBe(1);
  });
  it("lists the last 7 days oldest first", () => {
    const week = lastDays(days, 10, "2026-12-03");
    expect(week).toHaveLength(7);
    expect(week[6]).toEqual({ date: "2026-12-03", minutes: 10, met: true });
    expect(week[0].date).toBe("2026-11-27");
    expect(week[2].met).toBe(true); // 29 Nov
    expect(week[3].met).toBe(false);
  });
});

describe("merging this device's days with the account's", () => {
  it("keeps device-only days and lets the account win on a clash", () => {
    const merged = mergeDays({ a: day(5), b: day(10) }, { b: day(20) });
    expect(merged.a.minutes).toBe(5);
    expect(merged.b.minutes).toBe(20);
  });
});

describe("picking days", () => {
  it("blocks days after today", () => {
    expect(isFutureDay("2026-12-05", "2026-12-04")).toBe(true);
    expect(isFutureDay("2026-12-04", "2026-12-04")).toBe(false);
    expect(isFutureDay("2026-11-30", "2026-12-04")).toBe(false);
  });
  it("names today and yesterday", () => {
    expect(dayTitle("2026-12-04", "2026-12-04")).toBe("Today");
    expect(dayTitle("2026-12-03", "2026-12-04")).toBe("Yesterday");
    expect(dayTitle("2026-12-01", "2026-12-04")).toMatch(/1/);
  });
  it("adds to and removes from a past day without touching the others", () => {
    const days = { "2026-12-02": day(10) };
    const past = addLog(days["2026-12-02"], 5, 5000, "p");
    expect(past.minutes).toBe(15);
    expect(removeLog(past, "p").minutes).toBe(10);
    expect(streakOf({ ...days, "2026-12-03": day(10), "2026-12-04": day(10) }, 10, "2026-12-04")).toBe(3);
  });
});
