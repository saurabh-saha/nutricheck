import { describe, it, expect } from "vitest";
import { normalizeLog, logArray, latestCheckIn, upsertCheckIn, removeCheckIn, moveCheckIn, changeSince, changeText, checkInProblem, mergeLogs, backfillFromProfile, daysAgo } from "../src/utils/weightLog.js";

const T = "2026-12-13";
describe("weight check-in log (F-726)", () => {
  it("one check-in a day: a second weigh-in the same day replaces it", () => {
    let m = upsertCheckIn({}, "2026-12-01", 70, 1);
    m = upsertCheckIn(m, "2026-12-01", 69.6, 2);
    expect(logArray(m)).toEqual([{ date: "2026-12-01", kg: 69.6, createdAt: 2 }]);
  });
  it("oldest first, the latest is the newest day, deleting the latest makes the previous one current", () => {
    let m = {};
    for (const [d, kg] of [["2026-11-01", 72], ["2026-11-15", 71], ["2026-11-29", 69.5]]) m = upsertCheckIn(m, d, kg, 1);
    expect(latestCheckIn(m)).toMatchObject({ date: "2026-11-29", kg: 69.5 });
    m = removeCheckIn(m, "2026-11-29");
    expect(latestCheckIn(m)).toMatchObject({ date: "2026-11-15", kg: 71 });
    expect(latestCheckIn(removeCheckIn(removeCheckIn(m, "2026-11-15"), "2026-11-01"))).toBeNull();
  });
  it("editing a check-in's day moves it", () => {
    const m = moveCheckIn(upsertCheckIn({}, "2026-12-01", 70, 1), "2026-12-01", "2026-12-02", 69, 2);
    expect(logArray(m).map((r) => r.date)).toEqual(["2026-12-02"]);
  });
  it("change since the previous check-in, in words", () => {
    const rows = logArray({ "2026-11-01": { kg: 70, createdAt: 1 }, "2026-11-08": { kg: 69.5, createdAt: 1 }, "2026-11-15": { kg: 69.5, createdAt: 1 }, "2026-11-22": { kg: 70.2, createdAt: 1 } });
    expect(rows.map((_, i) => changeText(changeSince(rows, i)))).toEqual(["First check-in", "Down 0.5 kg", "No change", "Up 0.7 kg"]);
  });
  it("refuses a future date and an out of range weight", () => {
    expect(checkInProblem("2026-12-14", 70, T)).toMatch(/future/);
    expect(checkInProblem(T, 10, T)).toMatch(/between 20 and 300/);
    expect(checkInProblem(T, "", T)).not.toBe("");
    expect(checkInProblem(T, 70, T)).toBe("");
  });
  it("junk rows are dropped and weights rounded to 0.1", () => {
    expect(normalizeLog({ "2026-12-01": { kg: 70.04 }, bad: { kg: 70 }, "2026-12-02": { kg: -1 }, "2026-12-03": null })).toEqual({ "2026-12-01": { kg: 70, createdAt: 0 } });
  });
  it("merging this device with the account: the newest write of a day wins, both sides' other days are kept (guest migration)", () => {
    const m = mergeLogs({ "2026-12-01": { kg: 70, createdAt: 5 }, "2026-12-02": { kg: 69, createdAt: 1 } }, { "2026-12-01": { kg: 71, createdAt: 9 }, "2026-12-03": { kg: 68, createdAt: 1 } });
    expect(logArray(m).map((r) => [r.date, r.kg])).toEqual([["2026-12-01", 71], ["2026-12-02", 69], ["2026-12-03", 68]]);
  });
  it("a profile with only its latest weight backfills the first check-in, dated by weightUpdatedAt", () => {
    const iso = new Date(2026, 10, 29, 9).toISOString();
    expect(logArray(backfillFromProfile({ weight: 69.5, weightUpdatedAt: iso }, T))).toEqual([{ date: "2026-11-29", kg: 69.5, createdAt: new Date(iso).getTime() }]);
    expect(Object.keys(backfillFromProfile({ weight: 69.5 }, T))).toEqual([T]);
    expect(backfillFromProfile({}, T)).toEqual({});
  });
  it("days between a check-in and today", () => { expect(daysAgo("2026-11-29", T)).toBe(14); expect(daysAgo(T, T)).toBe(0); });
});
