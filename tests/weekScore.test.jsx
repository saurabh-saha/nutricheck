// F-758: Not started goals count 0 in the total; this week against last week.
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
vi.mock("firebase/auth", () => ({ getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), getDocs: vi.fn(async () => ({ docs: [] })), doc: vi.fn(), setDoc: vi.fn(), deleteDoc: vi.fn(), writeBatch: vi.fn() }));
vi.mock("../src/utils/firebaseConfig", () => ({ auth: { currentUser: null } }));
const { scoreFromStates, scoreOutOf10, CORE_ORDER, summarize } = await import("../src/utils/goalTracker.js");
const log = await import("../src/utils/goalScoreLog.js");
const { default: WeekCompare } = await import("../src/components/WeekCompare.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const states = (on = 0, almost = 0, slip = 0) => Object.fromEntries(CORE_ORDER.map((id, i) => [id, i < on ? "onTrack" : i < on + almost ? "almost" : i < on + almost + slip ? "slipping" : "notStarted"]));
const snap = (date, perGoal, extra = {}) => ({ date, perGoal, labels: {}, score: 99, total: 3, counts: {}, ...extra }); // stored score/total are ignored: judged again
const clean = (m) => log.normalizeScores(m);

describe("F-758 the score", () => {
  it("Not started counts 0 and stays in the total: nothing logged 0/10, one of nine 1.1, the 5+2+2 example 6.7", () => {
    expect(scoreFromStates({})).toEqual({ score: 0, total: 9 });
    expect(scoreOutOf10(scoreFromStates(states(0)).score, 9)).toBe(0);
    const one = scoreFromStates(states(1)); expect(scoreOutOf10(one.score, one.total)).toBe(1.1);
    const cto = scoreFromStates(states(5, 2, 2)); expect(cto).toEqual({ score: 6, total: 9 }); expect(scoreOutOf10(cto.score, cto.total)).toBe(6.7);
    expect(scoreFromStates({ ...states(9), "health-ldl": "slipping" })).toEqual({ score: 9, total: 10 }); // an extra goal counts too
    expect(summarize([]).total).toBe(0); // no goals at all stays "no score"
  });
});

describe("F-758 weeks", () => {
  it("weeks start on Monday: the week of Mon 14 Dec 2026 is 14-20 Dec, last week 7-13 Dec; a Sunday belongs to the week before", () => {
    expect(log.weekRange(new Date(2026, 11, 14))).toEqual({ start: "2026-12-14", end: "2026-12-20" });
    expect(log.weekRange(new Date(2026, 11, 20))).toEqual({ start: "2026-12-14", end: "2026-12-20" });
    expect(log.weekRange("2026-12-13")).toEqual({ start: "2026-12-07", end: "2026-12-13" });
    expect(log.lastWeekRange(new Date(2026, 11, 14))).toEqual({ start: "2026-12-07", end: "2026-12-13" });
    expect(log.lastWeekRange(new Date(2027, 0, 3))).toEqual({ start: "2026-12-21", end: "2026-12-27" });
  });
  it("last week is the average of its daily snapshots, each judged by today's rule from its states; a legacy snapshot needs no migration", () => {
    const m = clean({
      "2026-12-07": snap("2026-12-07", states(5, 2, 2)),            // 6.7
      "2026-12-08": snap("2026-12-08", { water: "onTrack" }),         // legacy: 1 of 1 stored as 10, now 1 of 9 = 1.1
      "2026-12-09": snap("2026-12-09", states(9)),                    // 10
      "2026-12-14": snap("2026-12-14", states(9)),                    // this week: not counted
      "2026-12-06": snap("2026-12-06", states(9)),                    // the week before: not counted
    });
    const r = log.lastWeekScore(m, new Date(2026, 11, 14));
    expect(r).toMatchObject({ days: 3, enough: true, estimated: false });
    expect(r.out10).toBe(Math.floor(((6.7 + 1.1 + 10) / 3) * 10 + 0.5) / 10); // 5.9
    expect(m["2026-12-08"]).toMatchObject({ score: 1, total: 9 });
  });
  it("fewer than 3 real days: no number; days without a snapshot are skipped; an estimated (backfilled) day never counts (F-759b)", () => {
    const two = clean({ "2026-12-07": snap("2026-12-07", states(9)), "2026-12-09": snap("2026-12-09", states(9)) });
    expect(log.lastWeekScore(two, new Date(2026, 11, 14))).toMatchObject({ enough: false, out10: null, days: 2 });
    const est = clean({ "2026-12-07": snap("2026-12-07", states(9)), "2026-12-10": snap("2026-12-10", states(9), { backfilled: true }), "2026-12-13": snap("2026-12-13", states(9)) });
    expect(log.lastWeekScore(est, new Date(2026, 11, 14))).toMatchObject({ enough: false, days: 2 }); // the backfilled day is ignored
    expect(log.lastWeekScore({ a: { date: "2026-12-08", total: 9, score: 9, backfilled: true }, b: { date: "2026-12-09", total: 9, score: 9 }, c: { date: "2026-12-10", total: 9, score: 9 }, d: { date: "2026-12-11", total: 9, score: 9 } }, new Date(2026, 11, 14)).days).toBe(3); // even if one reaches the maths unfiltered
    expect(log.lastWeekScore({}, new Date(2026, 11, 14)).enough).toBe(false);
  });
  it("the change: one decimal, compared on the shown numbers: +1.5, -0.8, no change", () => {
    expect(log.weekDelta(6.7, 5.2)).toEqual({ tenths: 15, text: "+1.5", dir: "up" });
    expect(log.weekDelta(4.4, 5.2)).toEqual({ tenths: -8, text: "-0.8", dir: "down" });
    expect(log.weekDelta(5.2, 5.2)).toEqual({ tenths: 0, text: "no change", dir: "same" });
    expect(log.weekDelta(6.7, null)).toBeNull();
  });
});

describe("F-758 the comparison chip", () => {
  const html = (last, now = 6.7) => renderToStaticMarkup(<WeekCompare now={now} last={last} />);
  it("shows 'Last week 5.2/10' and +1.5 (blue family), a drop in amber, no change in grey, 'no data yet' muted, nothing about estimates when backfilled (F-759)", () => {
    const h = html({ enough: true, out10: 5.2, days: 7, estimated: false });
    expect(h).toContain("Last week <b"); expect(h).toContain("5.2/10"); expect(h).toContain("+1.5"); expect(h).toContain("bg-blue-50");
    expect(html({ enough: true, out10: 8, days: 7 })).toMatch(/-1\.3[\s\S]*|bg-amber-50/); expect(html({ enough: true, out10: 8, days: 7 })).toContain("bg-amber-50");
    expect(html({ enough: true, out10: 6.7, days: 7 })).toContain("no change");
    expect(html({ enough: false, out10: null, days: 1 })).toContain("Last week: no data yet");
    expect(html({ enough: true, out10: 5.2, days: 3, estimated: true }).toLowerCase()).not.toContain("estimated");
    expect(renderToStaticMarkup(<WeekCompare now={1} last={null} />)).toBe("");
  });
});

describe("F-758 hero, sheet and History wiring", () => {
  it("the hero shows the comparison under the legend and its aria-label carries last week and the change; the sheet adds the last-week line; History has a Weekly row", async () => {
    const hero = (await import("../src/components/GoalHero.jsx?raw")).default;
    expect(hero).toContain("useLastWeek()"); expect(hero).toContain("<WeekCompare now={now} last={last}"); expect(hero).toContain("Last week ${last.out10} out of 10");
    expect(hero).toContain("<GoalScoreSheet goals={goals} last={last}");
    const sheet = (await import("../src/components/GoalScoreSheet.jsx?raw")).default;
    expect(sheet).toContain("Last week you scored {last.out10} (average of {last.days}"); expect(sheet).toContain("This week you are at");
    const hist = (await import("../src/components/GoalHistory.jsx?raw")).default;
    expect(hist).toContain('data-testid="weekly-row"'); expect(hist).toContain("<WeekCompare now={week} last={lastWeek}");
  });
});
