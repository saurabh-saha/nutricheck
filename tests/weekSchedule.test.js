import { describe, it, expect } from "vitest";
import { plannedSchedule, moveToNextDay, shiftAfterMove, scheduleFor, mondayOf, sessionDays } from "../src/utils/weekSchedule.js";

describe("week schedule", () => {
  it("starts from the plan's weekdays", () => {
    expect(plannedSchedule(4)).toEqual({ Mon: 0, Tue: 1, Thu: 2, Fri: 3 });
  });
  it("finds the Monday of a week", () => {
    expect(mondayOf(new Date(2026, 11, 2))).toBe("2026-11-30"); // Wed 2 Dec 2026
    expect(mondayOf(new Date(2026, 11, 6))).toBe("2026-11-30"); // Sunday
    expect(mondayOf(new Date(2026, 11, 7))).toBe("2026-12-07");
  });
  it("moves a workout into a free day and leaves the rest", () => {
    const { days, missed } = moveToNextDay(plannedSchedule(4), "Tue");
    expect(days).toEqual({ Mon: 0, Wed: 1, Thu: 2, Fri: 3 });
    expect(missed).toEqual([]);
  });
  it("pushes the next workout on when tomorrow is taken", () => {
    const { days, missed } = moveToNextDay(plannedSchedule(4), "Thu");
    expect(days).toEqual({ Mon: 0, Tue: 1, Fri: 2, Sat: 3 });
    expect(missed).toEqual([]);
  });
  it("chains through consecutive days", () => {
    const { days } = moveToNextDay(plannedSchedule(6), "Tue"); // Mon..Sat
    expect(days).toEqual({ Mon: 0, Wed: 1, Thu: 2, Fri: 3, Sat: 4, Sun: 5 });
  });
  it("counts a workout pushed past Sunday as missed", () => {
    const six = moveToNextDay(plannedSchedule(6), "Mon").days; // Tue..Sun
    const { days, missed } = moveToNextDay(six, "Sat");
    expect(days.Sun).toBe(4);
    expect(missed).toEqual([5]);
    expect(Object.values(days)).not.toContain(5);
  });
  it("ignores a day with no workout", () => {
    const base = plannedSchedule(4);
    expect(moveToNextDay(base, "Wed")).toEqual({ days: base, missed: [] });
  });
  it("only applies to the week it was made in, for the same plan", () => {
    const today = new Date(2026, 11, 1); // Tue 1 Dec
    const shift = shiftAfterMove({ sessionCount: 4, shift: null, fromDay: "Tue", today });
    expect(scheduleFor(4, shift, new Date(2026, 11, 3))).toEqual({ Mon: 0, Wed: 1, Thu: 2, Fri: 3 });
    expect(scheduleFor(4, shift, new Date(2026, 11, 8))).toEqual(plannedSchedule(4)); // next week
    expect(scheduleFor(3, shift, new Date(2026, 11, 3))).toEqual(plannedSchedule(3)); // a different plan
  });
  it("keeps earlier moves and missed workouts in the same week", () => {
    const today = new Date(2026, 11, 1);
    const a = shiftAfterMove({ sessionCount: 4, shift: null, fromDay: "Tue", today });
    const b = shiftAfterMove({ sessionCount: 4, shift: a, fromDay: "Wed", today: new Date(2026, 11, 2) });
    expect(b.days).toEqual({ Mon: 0, Thu: 1, Fri: 2, Sat: 3 });
  });
  it("lists each session's day, or null", () => {
    expect(sessionDays({ Mon: 0, Wed: 1 }, 3)).toEqual(["Mon", "Wed", null]);
  });
});
