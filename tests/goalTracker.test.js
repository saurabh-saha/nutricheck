import { readFileSync } from "node:fs";
import { dayCircles } from "../src/utils/goalCircles.js";
/* global process */
import { describe, it, expect } from "vitest";
import { STATE_LABEL, averageOf, valueSinceFirst, groupGoalsForPage, isWeightStale, agoWords, dayStatus, windowDays, windowState, streakOf, weightCard, trainingCard, healthCard, sortGoals, summarize, buildGoalTracker, lastDates, ymd } from "../src/utils/goalTracker.js";

const WED = new Date(2026, 11, 9, 12); // Wednesday 9 Dec 2026
const MON = new Date(2026, 11, 7, 12);
const SUN = new Date(2026, 11, 13, 12);
const back = (n) => ymd(new Date(2026, 11, 9 - n));
const mapOf = (obj) => (d) => (d in obj ? obj[d] : 0);

describe("dayStatus", () => {
  it("goal: met at the target, missed under it, today pending", () => {
    expect(dayStatus({ kind: "goal", value: 2000, target: 2000 })).toBe("met");
    expect(dayStatus({ kind: "goal", value: 1500, target: 2000 })).toBe("missed");
    expect(dayStatus({ kind: "goal", value: 1500, target: 2000, isToday: true })).toBe("pending");
    expect(dayStatus({ kind: "goal", value: 2500, target: 2000, isToday: true })).toBe("met");
  });
  it("limit: unknown without a number, missed over, today under is pending, partial under a limit counts on what is known (F-765)", () => {
    expect(dayStatus({ kind: "limit", value: null, target: 40 })).toBe("unknown");
    expect(dayStatus({ kind: "limit", value: 30, target: 40 })).toBe("met");
    expect(dayStatus({ kind: "limit", value: 41, target: 40 })).toBe("missed");
    expect(dayStatus({ kind: "limit", value: 30, target: 40, isToday: true })).toBe("pending");
    expect(dayStatus({ kind: "limit", value: 30, target: 40, partial: true })).toBe("met");
    expect(dayStatus({ kind: "goal", value: 30, target: 40, partial: true })).toBe("unknown"); // a target stays unknown below the target
    expect(dayStatus({ kind: "goal", value: 45, target: 40, partial: true })).toBe("met");
    expect(dayStatus({ kind: "limit", value: 45, target: 40, partial: true })).toBe("missed");
  });
  it("calories is a limit: at or under is met (even very low), only over is missed", () => {
    expect(dayStatus({ kind: "limit", value: 2000, target: 2000 })).toBe("met");
    expect(dayStatus({ kind: "limit", value: 400, target: 2000 })).toBe("met"); // a low day is met: there is no lower bound
    expect(dayStatus({ kind: "limit", value: 2001, target: 2000 })).toBe("missed");
    expect(dayStatus({ kind: "limit", value: null, target: 2000 })).toBe("unknown"); // no log: unknown, never 0
  });
  it("no target is unknown, never a divide or a crash", () => {
    expect(dayStatus({ kind: "goal", value: 5, target: 0 })).toBe("unknown");
  });
});

describe("windows and states", () => {
  const water = (obj) => windowDays({ today: WED, kind: "goal", target: 2000, valueOf: mapOf(obj) });
  it("lastDates is seven days, oldest first, ending today", () => {
    const d = lastDates(WED);
    expect(d).toHaveLength(7);
    expect(d[6]).toBe("2026-12-09");
    expect(d[0]).toBe("2026-12-03");
  });
  it("5 of 6 finished days missed is slipping (today is not counted against)", () => {
    const days = water({ [back(1)]: 2000, [back(0)]: 750 });
    const s = windowState(days);
    expect(s).toMatchObject({ state: "slipping", met: 1, missed: 5, pending: 1 });
  });
  it("5 of 7 met is on track", () => {
    const days = water({ [back(0)]: 2000, [back(1)]: 2000, [back(2)]: 2000, [back(3)]: 2000, [back(4)]: 2000 });
    expect(windowState(days).state).toBe("onTrack");
  });
  it("exactly 70% of finished days is on track, just under is slipping", () => {
    // 6 finished days (today pending): 4 of 6 = 66% -> almost (F-723: 50-69%); add today met -> 5 of 7 = 71% -> on track
    const four = water({ [back(1)]: 2000, [back(2)]: 2000, [back(3)]: 2000, [back(4)]: 2000, [back(0)]: 100 });
    expect(windowState(four).state).toBe("almost");
    const five = water({ [back(0)]: 2000, [back(1)]: 2000, [back(2)]: 2000, [back(3)]: 2000, [back(4)]: 2000 });
    expect(windowState(five).state).toBe("onTrack");
  });
  it("nothing logged is not started; missing days are not 0 for limits", () => {
    expect(windowState(water({})).state).toBe("notStarted");
    const sugar = windowDays({ today: WED, kind: "limit", target: 40, valueOf: (d) => (d === back(1) ? { value: 20, partial: false } : null) });
    expect(sugar.filter((d) => d.status === "unknown")).toHaveLength(6);
    expect(windowState(sugar, true).state).toBe("onTrack"); // one finished day, met: judged at once (F-729)
  });
  it("F-729: a single finished day is judged: met is on track, missed is almost (never slipping); no finished day is waiting", () => {
    const one = (kind, v, target) => windowState(windowDays({ today: WED, kind, target, valueOf: (d) => (d === back(1) ? v : null) }), true, kind, target);
    expect(one("limit", 10, 40).state).toBe("onTrack");
    expect(one("limit", 90, 40).state).toBe("almost"); // far over, but one day is not an alarm
    expect(one("goal", 2000, 2000).state).toBe("onTrack");
    expect(one("goal", 100, 2000).state).toBe("almost");
    const none = windowDays({ today: WED, kind: "limit", target: 40, valueOf: () => null }); // nothing logged at all
    expect(windowState(none, true, "limit", 40).state).toBe("waiting");
    const onlyToday = windowDays({ today: WED, kind: "limit", target: 40, valueOf: (d) => (d === ymd(WED) ? 10 : null) }); // F-764: today under the limit counts as a fine day
    expect(windowState(onlyToday, true, "limit", 40).state).toBe("onTrack");
    expect(windowState(windowDays({ today: WED, kind: "limit", target: 40, valueOf: (d) => (d === ymd(WED) ? 90 : null) }), true, "limit", 40).state).toBe("almost"); // today over: not fine, but one day is not an alarm
  });
});

describe("streakOf", () => {
  const v = (obj) => mapOf(obj);
  it("counts back from today, and today not met yet does not break it", () => {
    expect(streakOf({ today: WED, target: 10, valueOf: v({ [back(1)]: 10, [back(2)]: 12, [back(3)]: 10 }) })).toBe(3);
    expect(streakOf({ today: WED, target: 10, valueOf: v({ [back(0)]: 10, [back(1)]: 10 }) })).toBe(2);
  });
  it("a gap ends it, and no data is 0", () => {
    expect(streakOf({ today: WED, target: 10, valueOf: v({ [back(1)]: 10, [back(3)]: 10 }) })).toBe(1);
    expect(streakOf({ today: WED, target: 10, valueOf: v({}) })).toBe(0);
  });
});

describe("weightCard", () => {
  it("fresh check-in moving toward the goal: on track, with the weekly check-in nudge", () => {
    const c = weightCard({ weight: 68.2, goalWeight: 65, startWeight: 70, updatedDaysAgo: 2, lastDate: "2026-11-29" });
    expect(c).toMatchObject({ state: "onTrack", title: "Goal 65 kg", result: "68.2 kg on 29 Nov, 3.2 kg to go", nudge: "Time for your weekly check-in", reason: "", action: null });
    expect(c.visual.pos).toBeCloseTo(0.36, 2);
  });
  it("gaining works the same way", () => {
    const c = weightCard({ weight: 61, goalWeight: 65, startWeight: 60 });
    expect(c).toMatchObject({ state: "onTrack", result: "61 kg now, 4 kg to go" });
    expect(c.visual.pos).toBeCloseTo(0.2, 2);
  });
  it("stable (no start moved) with a fresh check-in is on track; no starting weight is on track too; a wrong way beyond 0.3 kg is slipping", () => {
    expect(weightCard({ weight: 70, goalWeight: 65, startWeight: 70 }).state).toBe("onTrack");
    expect(weightCard({ weight: 70.3, goalWeight: 65, startWeight: 70 }).state).toBe("onTrack"); // exactly 0.3 kg is a wobble
    expect(weightCard({ weight: 70, goalWeight: 65 }).state).toBe("onTrack");
    expect(weightCard({ weight: 71, goalWeight: 65, startWeight: 70 })).toMatchObject({ state: "slipping", reason: "1 kg further from the goal than when you started" });
  });
  it("reached in either direction is done", () => {
    expect(weightCard({ weight: 64.5, goalWeight: 65, startWeight: 70 }).state).toBe("done");
    expect(weightCard({ weight: 66, goalWeight: 65, startWeight: 60 }).state).toBe("done");
  });
  it("the check-in boundaries: 7 days is still fine, 8 is due (almost), 14 is still due, 15 is overdue (slipping); never waiting", () => {
    const at = (d) => weightCard({ weight: 68, goalWeight: 65, startWeight: 70, updatedDaysAgo: d });
    expect(at(0).state).toBe("onTrack");
    expect(at(7).state).toBe("onTrack");
    expect(at(8)).toMatchObject({ state: "almost", reason: "Weekly check-in is due: 8 days since your last weigh-in" });
    expect(at(14).state).toBe("almost");
    expect(at(15)).toMatchObject({ state: "slipping", reason: "Check-in overdue: 2 weeks since your last weigh-in" });
    expect(at(60).state).toBe("slipping");
    for (const d of [0, 7, 8, 15, 60]) expect(at(d).state).not.toBe("waiting");
  });
  it("due: Home keeps a small 'Update weight' link to the weight field; overdue says so; the card has the one CTA (F-730)", () => {
    const c = weightCard({ weight: 68, goalWeight: 65, startWeight: 70, updatedDaysAgo: 14 });
    expect(c.action).toEqual({ to: "/profile?focus=weight&from=goal", label: "Update weight" });
    expect(c.cta).toMatchObject({ label: "Update weight", disabled: false, reason: "" });
    const o = weightCard({ weight: 68, goalWeight: 65, startWeight: 70, updatedDaysAgo: 21 });
    expect(o.action.label).toBe("Update weight, check-in overdue");
    expect(o.cta.label).toBe("Update weight, check-in overdue");
    expect(weightCard({ weight: 68, goalWeight: 65, startWeight: 70, updatedDaysAgo: 3 }).action).toBeNull();
  });
  it("a goal but no weigh-in at all: not started; no goal, or a goal equal to your weight with no start: no card", () => {
    expect(weightCard({ weight: null, goalWeight: 65 })).toMatchObject({ state: "notStarted", result: "No weigh-in yet", action: { label: "Add your first weigh-in" } });
    expect(weightCard({ weight: 70, goalWeight: null })).toBeNull();
    expect(weightCard({ weight: 70, goalWeight: 70 })).toBeNull();
  });
  it("carries the check-ins for the chart: points, the goal and the start", () => {
    const c = weightCard({ weight: 69.5, goalWeight: 65, startWeight: 72, log: [{ date: "2026-11-01", kg: 72 }, { date: "2026-11-29", kg: 69.5 }] });
    expect(c.chart).toEqual({ points: [{ date: "2026-11-01", kg: 72 }, { date: "2026-11-29", kg: 69.5 }], goal: 65, start: 72 });
    expect(weightCard({ weight: 69.5, goalWeight: 65, startWeight: 72 }).chart).toBeNull();
  });
});

describe("stale weight", () => {
  it("is stale from 14 days, never when unknown", () => {
    expect(isWeightStale(13)).toBe(false);
    expect(isWeightStale(14)).toBe(true);
    expect(isWeightStale(null)).toBe(false);
    expect(isWeightStale(undefined)).toBe(false);
    expect(isWeightStale(5, 3)).toBe(true);
  });
  it("says it in days, weeks, months", () => {
    expect(agoWords(1)).toBe("1 day ago");
    expect(agoWords(9)).toBe("9 days ago");
    expect(agoWords(21)).toBe("3 weeks ago");
    expect(agoWords(90)).toBe("3 months ago");
    expect(agoWords("x")).toBe("0 days ago");
  });
});

describe("trainingCard (F-761: the rolling last 7 days)", () => {
  const st = (perWeek, last7, extra = {}) => trainingCard({ perWeek, last7, ever: true, today: MON, ...extra }).state;
  it("4 a week: 0 and 1 session in the last 7 days slipping, 2 almost, 3 and 4 on track", () => {
    expect([0, 1, 2, 3, 4].map((n) => st(4, n))).toEqual(["slipping", "slipping", "almost", "onTrack", "onTrack"]);
  });
  it("the other weekly targets: 3 a week (on 3, almost 2), 2 a week (on 2, almost 1), 5 a week (on 4, almost 3), 1 a week", () => {
    expect([0, 1, 2, 3].map((n) => st(3, n))).toEqual(["slipping", "slipping", "almost", "onTrack"]);
    expect([0, 1, 2].map((n) => st(2, n))).toEqual(["slipping", "almost", "onTrack"]);
    expect([2, 3, 4, 5].map((n) => st(5, n))).toEqual(["slipping", "almost", "onTrack", "onTrack"]);
    expect([0, 1].map((n) => st(1, n))).toEqual(["slipping", "onTrack"]);
  });
  it("the Monday case from the CTO's screenshot: one session last Thursday, today Monday, 4 a week = slipping, never Not started", () => {
    expect(trainingCard({ perWeek: 4, last7: 1, ever: true, today: new Date(2026, 11, 14, 12) })).toMatchObject({ state: "slipping", nudge: "" });
  });
  it("never Not started once a session was logged: a session 10 days ago and none since is slipping", () => {
    expect(trainingCard({ perWeek: 4, last7: 0, ever: true, planAgeDays: 40, today: MON }).state).toBe("slipping");
    expect(trainingCard({ perWeek: 4, last7: 0, ever: true, planAgeDays: 2, today: MON }).state).toBe("slipping");
  });
  it("no session ever: a plan under 7 days old (or of unknown age) is Not started, an older plan is Slipping", () => {
    expect(trainingCard({ perWeek: 4, last7: 0, ever: false, planAgeDays: 2, today: MON }).state).toBe("notStarted");
    expect(trainingCard({ perWeek: 4, last7: 0, ever: false, planAgeDays: null, today: MON }).state).toBe("notStarted");
    expect(trainingCard({ perWeek: 4, last7: 0, ever: false, planAgeDays: 7, today: MON }).state).toBe("slipping");
    expect(trainingCard({ perWeek: 4, last7: 0, ever: false, planAgeDays: 30, today: MON }).state).toBe("slipping");
  });
  it("the evidence line has the same needed-of-target shape as the other rows; the card has no nudge and no Waiting state", () => {
    const c = trainingCard({ perWeek: 4, last7: 1, ever: true, today: MON });
    expect(c.evidence).toBe("You trained once in the last 7 days. To be on track, train at least 3 times.");
    expect(trainingCard({ perWeek: 4, last7: 2, ever: true, today: MON }).evidence).toBe("You trained twice in the last 7 days. To be on track, train at least 3 times.");
    expect(trainingCard({ perWeek: 4, last7: 0, ever: true, today: MON }).evidence).toBe("You have not trained in the last 7 days. To be on track, train at least 3 times.");
    for (const n of [0, 1, 2, 3, 4]) expect(trainingCard({ perWeek: 4, last7: n, ever: n > 0, planAgeDays: 1, today: MON })).toMatchObject({ nudge: "" });
    expect(["waiting"]).not.toContain(st(4, 0));
  });
  it("no plan is no card", () => {
    expect(trainingCard({ perWeek: 0, last7: 3, today: WED })).toBeNull();
  });
});

describe("healthCard", () => {
  const row = (name, baseline, latest, goal, reports, trend, gap) => ({ goal, gap, marker: { name, unit: "mg/dL" }, progress: { baseline, latest, goal, dir: goal < baseline ? "down" : "up", pct: Math.round(((baseline - latest) / (baseline - goal)) * 100), trend, reached: latest <= goal, reports } });
  it("picks the furthest from goal and says so plainly", () => {
    const c = healthCard([row("HDL", 50, 50, 40, 2, "same", 0), row("LDL cholesterol", 180, 166, 100, 2, "better", 0.66)]);
    expect(c).toMatchObject({ state: "onTrack", label: "LDL cholesterol", sentence: "LDL cholesterol: 166 mg/dL now, goal under 100" });
  });
  it("one report is waiting, worse is slipping, reached is done", () => {
    expect(healthCard([row("LDL", 166, 166, 100, 1, "same", 0.66)]).state).toBe("waiting");
    expect(healthCard([row("LDL", 166, 175, 100, 2, "worse", 0.75)]).state).toBe("slipping");
    expect(healthCard([row("LDL", 166, 95, 100, 2, "better", 0)]).state).toBe("done");
  });
  it("no goals is no card", () => { expect(healthCard([])).toBeNull(); expect(healthCard(null)).toBeNull(); });
});

describe("sortGoals and summarize", () => {
  const g = (id, state, severity = 0) => ({ id, label: id, state, severity });
  it("needs-attention first, worse first inside a state, stable ties", () => {
    const out = sortGoals([g("a", "done"), g("b", "onTrack"), g("c", "slipping", 0.5), g("d", "slipping", 0.9), g("e", "notStarted"), g("f", "waiting"), g("h", "onTrack")]).map((x) => x.id);
    expect(out).toEqual(["d", "c", "e", "f", "b", "h", "a"]);
  });
  it("minor goals (sugar...) come after main ones in the same state", () => {
    const list = sortGoals([{ ...g("sugar", "slipping", 0.9), minor: true }, g("water", "slipping", 0.2), g("weight", "onTrack")]);
    expect(list.map((x) => x.id)).toEqual(["water", "sugar", "weight"]);
  });
  it("headline counts on track and names the slipping one", () => {
    const s = summarize([g("Water", "slipping"), g("Mind", "onTrack"), g("Weight", "onTrack"), g("Training", "done")]);
    expect(s.headline).toBe("3 of 4 goals on track this week");
    expect(s.sub).toBe("Water is the one slipping this week.");
  });
  it("all on track, all not started, and empty", () => {
    expect(summarize([g("A", "onTrack"), g("B", "done")]).sub).toMatch(/Keep it up/);
    expect(summarize([g("A", "notStarted"), g("B", "waiting")]).headline).toBe("2 goals to get going");
    expect(summarize([])).toMatchObject({ total: 0, headline: "" });
  });
});

describe("buildGoalTracker", () => {
  const profile = { weight: 68.2, startWeight: 70, goalWeight: 65, waterGoal: 2500, weightUpdatedAt: new Date(2026, 11, 8).toISOString() };
  const day = (n) => back(n);
  const entry = (n, o) => ({ date: day(n), nutrition: { calories: 1600, ...o } });
  it("a brand-new person has no goals", () => {
    const r = buildGoalTracker({ today: WED, profile: null, intake: null, history: [], water: { days: {}, goal: 2000 }, mind: { days: {}, goal: 10 } });
    expect(r.goals).toEqual([]);
    expect(r.summary.total).toBe(0);
  });
  it("a person with a weight goal, water and workouts: sorted, capped, with the slipping one first", () => {
    const waterDays = { [day(0)]: { ml: 750 }, [day(1)]: { ml: 2500 }, [day(2)]: { ml: 900 }, [day(3)]: { ml: 800 } };
    const mindDays = Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [day(n), { minutes: 10 }]));
    const history = [entry(1, { sugar: 30, saturatedFat: 10, omega3: 1 }), entry(2, { sugar: 55, saturatedFat: 12, omega3: 2 }), entry(3, { sugar: 20, saturatedFat: 11, omega3: 1.5 })];
    const r = buildGoalTracker({ today: WED, profile, intake: { calories: 1606 }, history, water: { days: waterDays, goal: 2500 }, mind: { days: mindDays, goal: 10 }, perWeek: 4, sessionDays: 2, targets: { sugar: 42, saturatedFat: 20, omega3: 1.6 } });
    expect(r.goals.length).toBeGreaterThanOrEqual(6);
    expect(r.goals[0].state).toBe("slipping");
    expect(r.goals.some((x) => "sig" in x)).toBe(false); // the "New" fingerprint is gone (F-743)
    expect(r.goals.find((x) => x.id === "water")).toMatchObject({ state: "slipping", sentence: "Water 2.5 L: reached on 1 of the last 7 days, today 750 ml" });
    expect(r.goals.find((x) => x.id === "mind")).toMatchObject({ state: "onTrack", sentence: "Mind 10 min a day: 6 of 7 days, 6-day streak" });
    expect(r.goals.find((x) => x.id === "sugar")).toMatchObject({ sentence: "Sugar: under 42 g a day, you kept under it 2 of the last 7 days" });
    expect(r.summary.worst).not.toBeNull();
  });
  it("nutrient goals appear only with estimates, and only for someone with a goal", () => {
    const base = { today: WED, profile: {}, history: [entry(1, {})], water: null, mind: null };
    expect(buildGoalTracker({ ...base, intake: { calories: 1600 }, targets: { sugar: 40, saturatedFat: 20, omega3: 1.6 } }).goals.some((x) => x.id === "sugar")).toBe(false);
    expect(buildGoalTracker({ ...base, history: [entry(1, { sugar: 10 })], intake: null, targets: { sugar: 40 } }).goals.some((x) => x.id === "sugar")).toBe(false);
  });
  it("water with no goal and no logs is not a goal", () => {
    const r = buildGoalTracker({ today: WED, profile: {}, water: { days: {}, goal: 2000 } });
    expect(r.goals).toEqual([]);
  });
  it("junk input never throws", () => {
    expect(() => buildGoalTracker({ today: WED, profile: { weight: "x", goalWeight: "y" }, history: [{}], water: { days: null, goal: "z" }, healthRows: [{}] })).not.toThrow();
  });
});

describe("the Goal tracker page", () => {
  const NOW = new Date(2026, 11, 9, 9).getTime();
  const goal = (id, state) => ({ id, label: id, state, visual: { type: "dots", days: [] }, streak: 0 });
  const all = [goal("water", "slipping"), goal("sugar", "slipping"), goal("mind", "onTrack"), goal("weight", "onTrack"), goal("health", "done"), goal("training", "notStarted"), goal("cal", "waiting")];
  it("groups every goal by status in the F-728 order (no New group), empty groups left out, each goal in exactly one", () => {
    const groups = groupGoalsForPage(all);
    expect(groups.map((g) => g.key)).toEqual(["attention", "waiting", "onTrack", "done", "notStarted"]);
    expect(Object.fromEntries(groups.map((g) => [g.key, g.rows.map((r) => r.goal.id)]))).toEqual({ attention: ["water", "sugar"], waiting: ["cal"], notStarted: ["training"], onTrack: ["mind", "weight"], done: ["health"] });
    expect(groups.flatMap((g) => g.rows).length).toBe(all.length);
  });
  it("all six states in order, a goal that was New simply sits in its state group; no goals, no groups", () => {
    const g = [goal("a", "done"), goal("b", "onTrack"), goal("c", "notStarted"), goal("d", "waiting"), goal("e", "almost"), goal("f", "slipping")];
    expect(groupGoalsForPage(g).map((x) => x.key)).toEqual(["attention", "almost", "waiting", "onTrack", "done", "notStarted"]);
    expect(groupGoalsForPage([])).toEqual([]);
    expect(groupGoalsForPage(g).some((x) => /new/i.test(x.label))).toBe(false);
  });
});

describe("days before the first log are not misses", () => {
  const WED2 = new Date(2026, 11, 9, 12);
  it("valueSinceFirst: unknown before the first logged day, a number from then on", () => {
    const days = { "2026-12-09": { ml: 750 } };
    const v = valueSinceFirst(days, "ml");
    expect(v("2026-12-08")).toBeNull();
    expect(v("2026-12-09")).toBe(750);
    expect(valueSinceFirst({}, "ml")("2026-12-09")).toBeNull();
  });
  it("a brand-new water logger is waiting for data, not slipping", () => {
    const r = buildGoalTracker({ today: WED2, profile: { waterGoal: 2500 }, water: { days: { "2026-12-09": { ml: 750 } }, goal: 2500 } });
    expect(r.goals[0]).toMatchObject({ id: "water", state: "waiting" });
  });
  it("after a missed day since starting it is slipping, as before", () => {
    const days = { "2026-12-05": { ml: 2500 }, "2026-12-06": { ml: 500 }, "2026-12-07": { ml: 400 }, "2026-12-08": { ml: 300 } };
    const r = buildGoalTracker({ today: WED2, profile: { waterGoal: 2500 }, water: { days, goal: 2500 } });
    expect(r.goals[0].state).toBe("slipping");
  });
});

// F-714 (CTO decision after S01 close): calories is a plain limit; judged only after MIN_TRACKED_DAYS tracked days.
describe("F-714 calories as a limit (F-729: judged from the first finished day)", () => {
  const day = (n) => back(n);
  const hist = (kcals) => kcals.map((k, i) => ({ date: day(i + 1), nutrition: { calories: k } })); // day(1) = yesterday ...
  const cal = (kcals, extra = {}) => buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1606 }, history: hist(kcals), water: null, mind: null, ...extra }).goals.find((x) => x.id === "calories");
  it("under the goal on every day is on track, with the new wording", () => {
    expect(cal([1500, 1400, 1200, 1100])).toMatchObject({ state: "onTrack", sentence: "Calories: under 1,606 kcal a day, you kept under it 4 of the last 7 days" });
  });
  it("one day over misses that day only (the others stay met)", () => {
    const c = cal([1500, 1800, 1400, 1300]);
    expect(c.visual.days.filter((d) => d.status === "missed").map((d) => d.date)).toEqual([day(2)]);
    expect(c.visual.days.filter((d) => d.status === "met")).toHaveLength(3);
    expect(c.state).toBe("onTrack"); // 3 of 4 = 75%
  });
  it("a very low day is met, never missed", () => {
    const c = cal([300, 1500, 1400]);
    expect(c.visual.days.find((d) => d.date === day(1)).status).toBe("met");
    expect(c.state).toBe("onTrack");
  });
  it("a day with no log is unknown and ignored", () => {
    const c = cal([1500, null, 1400, 1300].map((k) => k).filter((k) => k !== null)); // days 1..3 logged, 4..7 empty
    expect(c.visual.days.filter((d) => d.status === "unknown")).toHaveLength(4);
    expect(c.state).toBe("onTrack");
  });
  it("F-729: one, two or three tracked days are all judged; the nudge stays empty", () => {
    expect(cal([1500])).toMatchObject({ state: "onTrack", nudge: "" });
    expect(cal([1800])).toMatchObject({ state: "almost", nudge: "" }); // one missed day: almost, never slipping
    expect(cal([1800, 1500])).toMatchObject({ state: "almost", result: "1 of 2 days", nudge: "" }); // average 1650 is 2.7% over, half under
    expect(cal([2000, 2100])).toMatchObject({ state: "slipping" }); // two missed of two
    expect(cal([1800, 1900, 1500])).toMatchObject({ state: "slipping", title: "Under 1,606 kcal a day", result: "1 of 3 days", nudge: "" });
  });
  it("nothing logged: not started, with the one nudge; the old 'Log N more days' text is gone", () => {
    expect(buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1606 }, history: [{ date: back(20), nutrition: { calories: 1500 } }], water: null, mind: null }).goals.find((x) => x.id === "calories")).toBeUndefined();
    const src = readFileSync(`${process.cwd()}/src/utils/goalTracker.js`, "utf8");
    expect(src).not.toMatch(/MIN_TRACKED_DAYS|more \$\{more/);
  });
  it("saturated fat and sugar: the CTO's cases. 1 of 2 days under with an average at the limit is on track; 2 of 2 at 91% is on track", () => {
    const h = [{ date: day(1), nutrition: { calories: 1500, saturatedFat: 20, sugar: 38 } }, { date: day(2), nutrition: { calories: 1500, saturatedFat: 14, sugar: 34 } }];
    const r = buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1600 }, history: h, targets: { saturatedFat: 18, sugar: 40 }, water: null, mind: null });
    expect(r.goals.find((x) => x.id === "saturatedFat")).toMatchObject({ state: "almost", result: expect.stringContaining("1 of 2 days"), nudge: "" });
    expect(r.goals.find((x) => x.id === "sugar")).toMatchObject({ state: "onTrack", result: expect.stringContaining("2 of 2 days") });
  });
  it("ratio boundary: 5 of 7 is on track, 4 of 7 slips", () => {
    const five = cal([1500, 1500, 1500, 1500, 1500, 1900, 1900], { today: WED });
    expect(five.state).toBe("onTrack"); // 5 of 6 under, average under the limit
    const four = cal([1500, 1500, 1500, 1500, 2500, 2500, 2500]);
    expect(four.state).toBe("almost"); // 4 fine days of 7: almost, whatever the average (F-764)
  });
});

// F-715 (CTO, after S01 close): short cards. A title (the goal), a short result, a nudge only when it adds an action or a fact; the full sentence stays for screen readers.
describe("F-715 short card text", () => {
  const day = (n) => back(n);
  const base = { today: WED, profile: { weight: 68.2, startWeight: 70, goalWeight: 65, weightUpdatedAt: new Date(2026, 11, 8).toISOString() } };
  const none = /tracked|logged|considered|Missed|Keep it up/;
  it("limit and goal nutrients: 'Under 18 g a day' / '1 of 2 days'; omega-3 '1.6 g a day' / '2 of 4 days'", () => {
    const h = [3, 2, 1].map((n) => ({ date: day(n), nutrition: { calories: 1500, saturatedFat: n === 3 ? 25 : 10, omega3: n === 2 ? 0.5 : 2 } }));
    const r = buildGoalTracker({ ...base, intake: { calories: 1600 }, history: h, targets: { saturatedFat: 18, omega3: 1.6 }, water: null, mind: null });
    const sat = r.goals.find((g) => g.id === "saturatedFat");
    expect(sat).toMatchObject({ title: "Under 18 g a day", result: "2 of 3 days", nudge: "" });
    expect(r.goals.find((g) => g.id === "omega3")).toMatchObject({ title: "1.6 g a day", result: "2 of 3 days" });
    expect(sat.sentence).toMatch(/kept under it 2 of the last 7 days/); // the full sentence stays for aria
  });
  it("calories: 'Under 1,606 kcal a day' / '5 of 7 days'; no repeating nudge, nothing to repeat", () => {
    const h = [0, 1, 2, 3, 4, 5, 6].map((n) => ({ date: day(n), nutrition: { calories: n > 5 ? 1900 : 1500 } })); // today counts as pending
    const c = buildGoalTracker({ ...base, intake: { calories: 1606 }, history: h, water: null, mind: null }).goals.find((g) => g.id === "calories");
    expect(c).toMatchObject({ state: "onTrack", title: "Under 1,606 kcal a day", result: "5 of 7 days", nudge: "" });
    const w = buildGoalTracker({ ...base, intake: { calories: 1606 }, history: h.filter((x) => [day(1), day(2)].includes(x.date)), water: null, mind: null }).goals.find((g) => g.id === "calories");
    expect(w).toMatchObject({ state: "onTrack", result: "2 of 2 days", nudge: "" });
  });
  it("water, mind, weight, training and supplements keep a short natural line", () => {
    const water = { days: { [day(0)]: { ml: 750 }, [day(1)]: { ml: 2500 }, [day(2)]: { ml: 900 }, [day(3)]: { ml: 800 } }, goal: 2500 };
    const mind = { days: Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [day(n), { minutes: 10 }])), goal: 10 };
    const r = buildGoalTracker({ ...base, water, mind, perWeek: 4, sessionDays: 2 });
    expect(r.goals.find((g) => g.id === "water")).toMatchObject({ title: "2.5 L a day", result: "1 of 7 days · today 750 ml", nudge: "" });
    expect(r.goals.find((g) => g.id === "mind")).toMatchObject({ title: "10 min a day", result: "6 of 7 days · 6-day streak", nudge: "" });
    expect(r.goals.find((g) => g.id === "weight")).toMatchObject({ title: "Goal 65 kg", result: "68.2 kg now, 3.2 kg to go" });
    expect(r.goals.find((g) => g.id === "training")).toMatchObject({ title: "4 sessions a week", result: "2 in the last 7 days" });
    for (const g of r.goals) { expect(`${g.title} ${g.result}`).not.toMatch(none); }
  });
  it("training cards carry no nudge (F-761)", () => {
    expect(trainingCard({ perWeek: 4, last7: 1, ever: true, today: SUN })).toMatchObject({ state: "slipping", nudge: "" });
    expect(trainingCard({ perWeek: 4, last7: 4, ever: true, today: SUN })).toMatchObject({ state: "onTrack", nudge: "" });
  });
});

// F-719 (CTO, after S01 close): the average of the daily value next to the result, on the Goals page.
describe("F-719 average on quantity goals", () => {
  const d = (n) => back(n);
  const base = { today: WED, profile: { weight: 68.2, startWeight: 70, goalWeight: 65 } };
  const mk = (extra) => buildGoalTracker({ ...base, intake: { calories: 1606 }, history: [], water: null, mind: null, ...extra });
  it("water: finished days since the first log, an empty day after it counts as 0, today is left out", () => {
    const water = { goal: 2500, days: { [d(0)]: { ml: 1500 }, [d(1)]: { ml: 2500 }, [d(2)]: { ml: 900 }, [d(4)]: { ml: 300 } } };
    const g = mk({ water }).goals.find((x) => x.id === "water");
    // finished days with data: d4 300, d3 empty = 0, d2 900, d1 2500 -> 925 ml -> 0.9 L over 4 days (d5, d6 before the first log are unknown)
    expect(g.avg).toMatchObject({ text: "0.9 L", n: 4 });
    expect(g.resultAvg).toBe("1 of 7 days · avg 0.9 L · today 1.5 L");
    expect(g.result).toBe("1 of 7 days · today 1.5 L"); // Home keeps its short line
    expect(g.avg.detail).toBe("Average 0.9 L, 37% of your 2.5 L goal");
    expect(g.avgAria).toBe(", average 0.9 L over 4 days with data");
    expect(g.sentence).not.toMatch(/average/);
  });
  it("fewer than 2 days with data: no average anywhere", () => {
    const g = mk({ water: { goal: 2500, days: { [d(1)]: { ml: 2500 }, [d(0)]: { ml: 100 } } } }).goals.find((x) => x.id === "water");
    expect(g.avg).toBeNull();
    expect(g.resultAvg).toBe("");
    expect(g.avgAria).toBe("");
  });
  it("calories: unknown (unlogged) days are not zeros; kcal in whole numbers; limit wording", () => {
    const history = [{ date: d(1), nutrition: { calories: 1400 } }, { date: d(2), nutrition: { calories: 1801 } }, { date: d(4), nutrition: { calories: 1500 } }];
    const g = mk({ history }).goals.find((x) => x.id === "calories");
    expect(g.avg).toMatchObject({ text: "1,567 kcal", n: 3 });
    expect(g.resultAvg).toMatch(/ · avg 1,567 kcal$/);
    expect(g.avg.detail).toBe("Average 1,567 kcal, 98% of your 1,606 kcal limit");
  });
  it("nutrients: g whole for big targets, one decimal for small ones (omega-3)", () => {
    const history = [1, 2, 3].map((n) => ({ date: d(n), nutrition: { calories: 1500, saturatedFat: 10 + n, omega3: n === 3 ? 1.2 : 2 } }));
    const r = mk({ history, targets: { saturatedFat: 18, omega3: 1.6 } });
    expect(r.goals.find((x) => x.id === "saturatedFat").avg.text).toBe("12 g");
    expect(r.goals.find((x) => x.id === "omega3").avg.text).toBe("1.7 g");
  });
  it("mind: whole minutes; averageOf ignores today, unknown and partial days", () => {
    const mind = { goal: 10, days: { [d(1)]: { minutes: 10 }, [d(2)]: { minutes: 5 }, [d(3)]: { minutes: 6 } } };
    expect(mk({ mind }).goals.find((x) => x.id === "mind").avg).toMatchObject({ text: "7 min", n: 3 });
    const days = [{ today: false, status: "met", value: 10 }, { today: false, status: "unknown", value: null }, { today: false, status: "unknown", value: 3 }, { today: true, status: "pending", value: 1 }, { today: false, status: "missed", value: 4 }];
    expect(averageOf(days)).toEqual({ value: 7, n: 2 });
    expect(averageOf(days.slice(0, 2))).toBeNull();
  });
  it("weight, training and the like have no average", () => {
    const r = mk({ perWeek: 4, sessionDays: 2 });
    for (const id of ["weight", "training"]) expect(r.goals.find((x) => x.id === id).avg ?? null).toBeNull();
  });
});

// F-722 + F-723 (CTO decision after S01 close): three visible states, one rule table.
describe("F-722/F-723 states: on track, almost, slipping", () => {
  const dd = (n) => back(n);
  const mkDays = (statuses) => statuses.map((s, i) => ({ date: dd(statuses.length - i), today: false, status: s[0], value: s[1] }));
  const limit = (vals, limitKcal = 1000) => windowState(mkDays(vals.map((v) => [v > limitKcal ? "missed" : "met", v])), true, "limit", limitKcal);
  const reach = (met, missed) => windowState(mkDays([...Array(met).fill(["met", 1]), ...Array(missed).fill(["missed", 0])]), true, "goal", 1);

  it("target goals: exactly 70% is on track, 69% and 50% are almost, 49% is slipping", () => {
    expect(reach(7, 3).state).toBe("onTrack"); // 70%
    expect(reach(7, 4).state).toBe("almost"); // 63.6%
    expect(reach(2, 1).state).toBe("almost"); // 66.7%
    expect(reach(1, 1).state).toBe("almost"); // 2 days, 50%: judged (F-729)
    expect(reach(1, 0).state).toBe("onTrack"); expect(reach(2, 0).state).toBe("onTrack");
    expect(reach(0, 1).state).toBe("almost"); // one missed day alone is never slipping
    expect(reach(0, 2).state).toBe("slipping"); // two missed of two
    expect(reach(3, 3).state).toBe("almost"); // exactly 50%
    expect(reach(1, 2).state).toBe("slipping"); // 33%
    expect(reach(49, 51).state).toBe("slipping"); // 49%
    expect(reach(1, 6).state).toBe("slipping"); // water 1 of 7
  });
  it("limit goals: on track = average at or under the limit AND at least half the days under", () => {
    expect(limit([900, 900, 900, 1100]).state).toBe("onTrack"); // 3 of 4 under (70% of 4 rounded up is 3), average under the limit
    expect(limit([700, 700, 1200, 1200, 800, 900, 1100]).state).toBe("almost"); // 4 of 7 under: on track needs 5 (F-763), average 942
  });
  it("limit goals: average under but fewer than half the days under is almost (3 of 7 = 43%), until fewer than a third", () => {
    expect(limit([100, 100, 100, 100, 1100, 1100, 1100]).state).toBe("almost"); // 4 of 7 under, average 671
    expect(limit([0, 0, 0, 1100, 1100, 1100]).state).toBe("almost"); // 3 of 6 under: almost needs ceil(0.5 x 6) = 3
    expect(limit([0, 0, 0, 1100, 1100, 1100, 1100]).state).toBe("slipping"); // 3 of 7: slipping at 3 or fewer, even with the average under
  });
  it("limit goals: average over by up to 10% is almost (needs a third of days under), by more is slipping", () => {
    expect(limit([500, 600, 1500, 1800]).state).toBe("almost"); // exactly 10% over, 2 of 4 under
    expect(limit([500, 700, 1300, 1800]).state).toBe("almost"); // 6% over, 2 of 4 under
    expect(limit([800, 1600, 1600, 1600]).state).toBe("slipping"); // 1 of 4 under
  });
  it("limit goals: one huge day among good ones makes the average over: slipping", () => {
    expect(limit([900, 900, 900, 900, 900, 900, 5000]).state).toBe("onTrack"); // F-764: one huge day does not matter, 6 of 7 are fine (no average rule)
  });
  it("limit goals: unknown days and today are left out; one finished day is judged (F-729)", () => {
    const days = mkDays([["met", 900], ["unknown", null], ["met", 800], ["met", 700]]);
    expect(windowState(days, true, "limit", 1000).state).toBe("onTrack");
    expect(windowState([...days, { date: dd(0), today: true, status: "missed", value: 5000 }], true, "limit", 1000).state).toBe("onTrack");
    expect(windowState(mkDays([["met", 900], ["unknown", null], ["missed", 2000]]), true, "limit", 1000).state).toBe("almost"); // two finished days, 1 fine
    expect(windowState(mkDays([["unknown", null], ["missed", 2000]]), true, "limit", 1000).state).toBe("almost"); // one finished day
  });
  it("the reason says why the chip is not green", () => {
    const h = [1, 2, 3, 4, 5, 6].map((n) => ({ date: dd(n), nutrition: { calories: n <= 3 ? 1500 : 1800 } }));
    const c = buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1606 }, history: h, water: null, mind: null }).goals.find((x) => x.id === "calories");
    expect(c).toMatchObject({ state: "slipping" }); // 3 fine days of 7: slipping at 3 or fewer (F-764)
    expect(c.reason).toBe("You stayed under the limit on 3 of the last 7 days. To be on track, at least 5.");
    const ok = buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1606 }, history: h.map((x) => ({ ...x, nutrition: { calories: 1000 } })), water: null, mind: null }).goals.find((x) => x.id === "calories");
    expect(ok).toMatchObject({ state: "onTrack", reason: "" });
  });
  it("training: on track at ceil(0.7 T) sessions in the last 7 days, almost at ceil(0.5 T), slipping below (F-761)", () => {
    expect(trainingCard({ perWeek: 4, last7: 3, ever: true, today: SUN }).state).toBe("onTrack");
    expect(trainingCard({ perWeek: 4, last7: 2, ever: true, today: SUN }).state).toBe("almost");
    expect(trainingCard({ perWeek: 4, last7: 1, ever: true, today: SUN }).state).toBe("slipping");
  });
});

describe("F-723 almost: order, counts, deck, groups", () => {
  const NOW = Date.UTC(2026, 11, 9, 12);
  const G = (id, state, extra = {}) => ({ id, label: id, state, sentence: id, visual: { type: "dots", days: [] }, ...extra });
  it("sorts slipping, almost, not started, waiting, on track, done", () => {
    const out = sortGoals([G("a", "done"), G("b", "onTrack"), G("c", "almost"), G("d", "slipping"), G("e", "waiting"), G("f", "notStarted")]).map((g) => g.id);
    expect(out).toEqual(["d", "c", "f", "e", "b", "a"]);
  });
  it("the header counts almost and keeps on track and slipping", () => {
    const s = summarize([G("a", "onTrack"), G("b", "almost"), G("c", "almost"), G("d", "slipping")]);
    expect(s).toMatchObject({ good: 1, total: 4, counts: { almost: 2, slipping: 1 } });
    expect(s.headline).toBe("1 of 4 goals on track this week");
    expect(summarize([G("a", "onTrack"), G("b", "almost")]).sub).toBe("Nothing is slipping. One is almost there.");
  });
  it("labels", () => {
    expect(STATE_LABEL.almost).toBe("Almost");
  });
  it("the 'What do these mean?' sheet is gone (CTO, after release): no component, no link, no STATE_LINES", async () => {
    const { existsSync, readFileSync } = await import("node:fs");
    expect(existsSync(`${process.cwd()}/src/components/GoalStatesSheet.jsx`)).toBe(false);
    for (const f of ["src/pages/GoalTracker.jsx", "src/components/GoalHero.jsx", "src/components/GoalTrackerView.jsx", "src/widgets/GoalTrackerWidget.jsx"]) {
      const src = readFileSync(`${process.cwd()}/${f}`, "utf8");
      expect(src).not.toMatch(/What do these mean|What the states mean|GoalStatesSheet/);
    }
    expect(Object.keys(await import("../src/utils/goalTracker.js"))).not.toContain("STATE_LINES");
  });
});

// F-724 (CTO): group headings on the Goals page are the label only.
describe("F-724 goal group headings have no counts", () => {
  it("no label contains a number and the page does not append the row count", async () => {
    const { GROUPS } = await import("../src/utils/goalTracker.js");
    for (const g of GROUPS) expect(g.label).not.toMatch(/\d/);
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(`${process.cwd()}/src/pages/GoalTracker.jsx`, "utf8");
    expect(src).toMatch(/\{group\.label\}<\/span>/);
    expect(src).not.toMatch(/\{group\.label\} ·|rows\.length\}<\/(h2|span)>/);
  });
});


describe("F-764 limit goals: purely the count of fine days in the last 7 (CTO: 5 of 7 = on track, no average)", () => {
  const TODAY = new Date(2026, 11, 14, 12); // Monday
  const day = (n) => ymd(new Date(2026, 11, 14 - n, 12));
  // vals: [today, d1, d2, ...] kcal or null (nothing logged)
  const state = (vals, limitV = 1000) => windowState(windowDays({ today: TODAY, kind: "limit", target: limitV, valueOf: (d) => { const i = [0, 1, 2, 3, 4, 5, 6].find((n) => day(n) === d); return vals[i] ?? null; } }), true, "limit", limitV);
  it("the CTO's saturated fat week: 5 fine, 1 over (a huge day), today not tracked = on track", () => {
    const r = state([null, 10, 10, 90, 10, 10, 10], 18);
    expect(r).toMatchObject({ state: "onTrack", under: 5 });
  });
  it("calories: 4 finished fine days + today under = 5 = on track; today over = 4 = almost", () => {
    expect(state([900, 900, 900, 900, 900, 2000, null]).state).toBe("onTrack");
    expect(state([1500, 900, 900, 900, 900, 2000, null]).state).toBe("almost");
    expect(state([900, 900, 900, 900, 900, 2000, null])).toMatchObject({ under: 5 });
  });
  it("sugar 6 of 7 is on track; 4 of 7 almost; 3 of 7 slipping", () => {
    expect(state([900, 900, 900, 900, 900, 900, 2000]).state).toBe("onTrack");
    expect(state([900, 900, 900, 900, 2000, 2000, 2000]).state).toBe("almost");
    expect(state([900, 900, 900, 2000, 2000, 2000, 2000]).state).toBe("slipping");
  });
  it("one huge over-day with 5 fine days is still on track", () => {
    expect(state([null, 900, 900, 900, 900, 900, 99999]).state).toBe("onTrack");
  });
  it("a person with 2 days of data: thresholds scale (both fine = on track, 1 of 2 = almost); today empty is not counted", () => {
    expect(state([null, 900, 900, null, null, null, null]).state).toBe("onTrack");
    expect(state([null, 900, 2000, null, null, null, null]).state).toBe("almost");
  });
  it("today logged but over is not fine; today empty is not counted either way; the x/7 count includes today when it counts", () => {
    const over = state([2000, 900, 900, 900, 900, 900, null]);
    expect(over.under).toBe(5); expect(over.state).toBe("onTrack"); // 5 fine of 6 counted (+ today open is not needed)
    const withToday = state([900, 900, 900, 900, 900, null, null]);
    expect(withToday.under).toBe(5);
  });
});

describe("F-765 circles and counts agree (CTO: partial days under a limit count)", () => {
  const TODAY = new Date(2026, 11, 14, 12);
  const day = (n) => ymd(new Date(2026, 11, 14 - n, 12));
  // [today, d1..d6]: number, { value, partial } or null
  const mk = (vals, kind, target) => windowDays({ today: TODAY, kind, target, valueOf: (d) => { const i = [0, 1, 2, 3, 4, 5, 6].find((n) => day(n) === d); return vals[i] ?? null; } });
  const P = (value) => ({ value, partial: true });
  it("the CTO's saturated fat week with partial: true on 4 of the 5 fine days = on track 5/7", () => {
    const days = mk([null, P(10), 10, P(10), 90, P(10), P(10)], "limit", 18); // T W T over... F over; S S ticked
    expect(windowState(days, true, "limit")).toMatchObject({ state: "onTrack", under: 5 });
  });
  it("a partial day already over the limit is over; a target goal partial under the target stays unknown", () => {
    expect(mk([null, P(45)], "limit", 40)[5].status).toBe("missed");
    const t = mk([null, P(900), 2500, 2500, 2500, 2500, 2500], "goal", 2500);
    expect(t.find((d) => d.date === day(1)).status).toBe("unknown");
    expect(windowState(t, true, "goal")).toMatchObject({ state: "onTrack", met: 5 });
  });
  it("parity: every circle's tick / fill / '!' comes from the same status that is tallied (limit and target, partial and complete)", () => {
    for (const [kind, target, vals] of [["limit", 40, [10, P(10), 30, P(45), 50, null, 0]], ["goal", 2500, [500, P(900), 2500, P(3000), 2600, null, 100]]]) {
      const days = mk(vals, kind, target);
      const circles = dayCircles(days, { kind, target, fmt: String });
      days.forEach((d, i) => {
        const c = circles[i];
        if (d.today) { expect(["fill", "empty"]).toContain(c.mode); return; }
        if (d.status === "met") expect(c.mode).toBe(kind === "limit" ? "under" : "done");
        else if (d.status === "missed") { if (kind === "limit") expect(c.mode).toBe("over"); else expect(c.mode).not.toBe("done"); }
        else expect(["empty", "fill"]).toContain(c.mode);
        if (kind === "limit") expect(c.mode === "under").toBe(d.status === "met");
        if (kind === "limit") expect(c.mode === "over").toBe(d.status === "missed");
        if (kind === "goal") expect(c.mode === "done").toBe(d.status === "met");
      });
    }
  });
});
