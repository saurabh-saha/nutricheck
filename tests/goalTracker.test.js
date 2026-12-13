import { readFileSync } from "node:fs";
/* global process */
import { describe, it, expect } from "vitest";
import { STATE_LABEL, averageOf, valueSinceFirst, groupGoalsForPage, unsnoozeGoal, nextCheck, isWeightStale, agoWords, signature, cleanSeen, isNewGoal, hiddenUntil, markSeen, snoozeGoal, planDeck, deckBadge, DAY_MS, dayStatus, windowDays, windowState, streakOf, weightCard, trainingCard, healthCard, sortGoals, summarize, buildGoalTracker, lastDates, ymd } from "../src/utils/goalTracker.js";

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
  it("limit: unknown without a number, missed over, today under is pending, partial under is unknown", () => {
    expect(dayStatus({ kind: "limit", value: null, target: 40 })).toBe("unknown");
    expect(dayStatus({ kind: "limit", value: 30, target: 40 })).toBe("met");
    expect(dayStatus({ kind: "limit", value: 41, target: 40 })).toBe("missed");
    expect(dayStatus({ kind: "limit", value: 30, target: 40, isToday: true })).toBe("pending");
    expect(dayStatus({ kind: "limit", value: 30, target: 40, partial: true })).toBe("unknown");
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
    const none = windowDays({ today: WED, kind: "limit", target: 40, valueOf: (d) => (d === ymd(WED) ? 10 : null) }); // only today: nothing finished
    expect(windowState(none, true, "limit", 40).state).toBe("waiting");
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

describe("trainingCard", () => {
  it("done when all sessions are done", () => {
    expect(trainingCard({ perWeek: 4, doneDays: 4, today: WED })).toMatchObject({ state: "done", sentence: "4 of 4 sessions done this week" });
  });
  it("on track when at or above the pace, slipping below it", () => {
    expect(trainingCard({ perWeek: 4, doneDays: 2, today: WED }).state).toBe("onTrack"); // expected floor(4*3/7)=1
    expect(trainingCard({ perWeek: 4, doneDays: 1, today: SUN }).state).toBe("slipping"); // expected 4
    expect(trainingCard({ perWeek: 4, doneDays: 0, today: WED }).state).toBe("almost"); // 1 behind the pace of 1, and all 4 still fit in 5 days (F-723)
  });
  it("Monday with nothing yet is not started, not slipping", () => {
    expect(trainingCard({ perWeek: 4, doneDays: 0, today: MON }).state).toBe("notStarted");
  });
  it("no plan is no card", () => {
    expect(trainingCard({ perWeek: 0, doneDays: 3, today: WED })).toBeNull();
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
    expect(r.goals.every((x) => typeof x.sig === "string")).toBe(true);
    expect(r.goals.find((x) => x.id === "water")).toMatchObject({ state: "slipping", sentence: "Water 2.5 L: reached on 1 of the last 7 days, today 750 ml" });
    expect(r.goals.find((x) => x.id === "mind")).toMatchObject({ state: "onTrack", sentence: "Mind 10 min a day: 6 of 7 days, 6-day streak" });
    expect(r.goals.find((x) => x.id === "sugar")).toMatchObject({ sentence: "Sugar: under 42 g a day, you kept under it 2 of the last 3 tracked days" });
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

describe("freshness: new, seen, snoozed", () => {
  const NOW = new Date(2026, 11, 9, 9).getTime();
  const goal = (id, state, extra = {}) => ({ id, label: id, state, visual: { type: "dots", days: [] }, streak: 0, ...extra });
  it("signature is the state plus a coarse milestone, so small moves are not news", () => {
    expect(signature(goal("w", "onTrack"))).toBe("onTrack:");
    expect(signature(goal("w", "onTrack", { streak: 8 }))).toBe("onTrack:s7");
    expect(signature(goal("w", "onTrack", { streak: 9 }))).toBe("onTrack:s7");
    expect(signature(goal("w", "onTrack", { streak: 14 }))).toBe("onTrack:s14");
    expect(signature({ ...goal("weight", "onTrack"), area: "weight", visual: { type: "bar", pos: 0.3 } })).toBe("onTrack:q1");
    expect(signature({ ...goal("weight", "onTrack"), area: "weight", visual: { type: "bar", pos: 0.34 } })).toBe("onTrack:q1");
    expect(signature({ ...goal("weight", "onTrack"), area: "weight", visual: { type: "bar", pos: 0.5 } })).toBe("onTrack:q2");
    expect(signature({ ...goal("training", "onTrack"), visual: { type: "steps", done: 2 } })).toBe("onTrack:d2");
  });
  it("never seen is new; seen is not; a changed state is new again", () => {
    const g = goal("water", "onTrack");
    expect(isNewGoal(g, {})).toBe(true);
    const store = markSeen({}, g, NOW);
    expect(isNewGoal(g, store)).toBe(false);
    expect(isNewGoal(goal("water", "slipping"), store)).toBe(true);
  });
  it("a seen goal stays out for 7 days; a slipping one is never hidden from Home (F-732)", () => {
    const ok = goal("mind", "onTrack"), bad = goal("water", "slipping");
    const store = markSeen(markSeen({}, ok, NOW), bad, NOW);
    expect(hiddenUntil(ok, store)).toBe(NOW + 7 * DAY_MS);
    expect(hiddenUntil(bad, store)).toBe(NOW + DAY_MS);
    expect(planDeck([ok, bad], store, NOW + 1000).ids).toEqual(["water"]); // seen a moment ago: still in the deck
    expect(planDeck([ok, bad], snoozeGoal(store, bad, NOW), NOW + 1000).ids).toEqual(["water"]); // even with a stored snooze
    expect(planDeck([ok, bad], store, NOW + 7 * DAY_MS).ids).toEqual(["water"]); // an on-track goal never shows on Home (F-716), however long ago it was seen
  });
  it("Not now snoozes 7 days (1 for slipping) and a change breaks through the snooze", () => {
    const ok = goal("mind", "onTrack");
    const store = snoozeGoal({}, ok, NOW);
    expect(hiddenUntil(ok, store)).toBe(NOW + 7 * DAY_MS);
    expect(planDeck([ok], store, NOW + DAY_MS).ids).toEqual([]);
    const changed = goal("mind", "slipping");
    expect(planDeck([changed], store, NOW + DAY_MS).ids).toEqual(["mind"]);
    expect(planDeck([changed], store, NOW + DAY_MS).newIds).toEqual(["mind"]);
  });
  it("order: slipping, then new, then the rest that are due again", () => {
    const a = goal("a", "onTrack"), b = goal("b", "onTrack"), c = goal("c", "slipping"), d = goal("d", "notStarted");
    const store = markSeen(markSeen({}, a, NOW - 8 * DAY_MS), c, NOW - 2 * DAY_MS); // a is due again (not new), c is due again (slipping)
    const deck = planDeck([a, b, c, d], store, NOW);
    expect(deck.ids).toEqual(["c", "d"]); // F-716: slipping, then new not-started; on-track goals (a, b) stay off Home
    expect(deck.newIds).toEqual(["d"]);
    expect(deck.attention).toBe(1);
  });
  it("all caught up when every goal was seen recently; says when to look next", () => {
    const a = goal("a", "onTrack"), b = goal("b", "slipping");
    const store = markSeen(markSeen({}, a, NOW), b, NOW);
    const deck = planDeck([a, b], store, NOW + 1000);
    expect(deck).toMatchObject({ ids: ["b"], caughtUp: false }); // F-732: never caught up while a goal is slipping
    expect(planDeck([a], store, NOW + 1000)).toMatchObject({ ids: [], caughtUp: true, next: "in 7 days" });
    const later = planDeck([a], markSeen({}, a, NOW), NOW + 2 * DAY_MS);
    expect(later).toMatchObject({ caughtUp: true, next: "in 5 days" });
  });
  it("no goals is not 'caught up'", () => {
    expect(planDeck([], {}, NOW)).toMatchObject({ ids: [], caughtUp: false });
  });
  it("badge: new first, then to look at, else nothing", () => {
    expect(deckBadge({ newCount: 1, count: 4 })).toBe("1 new");
    expect(deckBadge({ newCount: 0, count: 3 })).toBe("3 to look at");
    expect(deckBadge({ newCount: 0, count: 0 })).toBe("");
  });
  it("cleanSeen survives junk and keeps the newest 40", () => {
    expect(cleanSeen(null)).toEqual({});
    expect(cleanSeen([1])).toEqual({});
    expect(cleanSeen({ a: 5, b: { sig: 3 }, c: { sig: "x", seenAt: 1 } })).toEqual({ c: { sig: "x", seenAt: 1, snoozedUntil: 0 } });
    const many = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`g${i}`, { sig: "s", seenAt: i }]));
    expect(Object.keys(cleanSeen(many))).toHaveLength(40);
    expect(cleanSeen(many).g59).toBeDefined();
  });
});

describe("the Goal tracker page", () => {
  const NOW = new Date(2026, 11, 9, 9).getTime();
  const goal = (id, state) => ({ id, label: id, state, visual: { type: "dots", days: [] }, streak: 0 });
  const all = [goal("water", "slipping"), goal("sugar", "slipping"), goal("mind", "onTrack"), goal("weight", "onTrack"), goal("health", "done"), goal("training", "notStarted"), goal("cal", "waiting")];
  it("groups every goal by status in the F-728 order, with empty groups left out; an unseen on-track goal stays in On track, marked fresh", () => {
    const store = [goal("mind", "onTrack"), goal("health", "done"), goal("training", "notStarted"), goal("cal", "waiting"), goal("water", "slipping")].reduce((st, g) => markSeen(st, g, NOW), {});
    const groups = groupGoalsForPage(all, store, NOW);
    expect(groups.map((g) => g.key)).toEqual(["attention", "waiting", "notStarted", "onTrack", "done"]);
    expect(Object.fromEntries(groups.map((g) => [g.key, g.rows.map((r) => r.goal.id)]))).toEqual({ attention: ["water", "sugar"], waiting: ["cal"], notStarted: ["training"], onTrack: ["mind", "weight"], done: ["health"] });
    expect(groups.find((g) => g.key === "onTrack").rows.map((r) => r.fresh)).toEqual([false, true]); // weight is unseen: it keeps its New badge
    expect(groups.flatMap((g) => g.rows).length).toBe(all.length); // every goal in exactly one group
  });
  it("an unseen goal that is waiting or not started is New (between Almost there and Waiting); order of all seven groups", () => {
    const g = [goal("a", "done"), goal("b", "onTrack"), goal("c", "notStarted"), goal("d", "waiting"), goal("e", "almost"), goal("f", "slipping"), goal("n", "waiting")];
    const seen = g.filter((x) => x.id !== "n").reduce((st, x) => markSeen(st, x, NOW), {});
    expect(groupGoalsForPage(g, seen, NOW).map((x) => x.key)).toEqual(["attention", "almost", "new", "waiting", "notStarted", "onTrack", "done"]);
  });
  it("a seen goal is in its state group; no goals, no groups", () => {
    expect(groupGoalsForPage([goal("a", "onTrack")], markSeen({}, goal("a", "onTrack"), NOW), NOW).map((g) => g.key)).toEqual(["onTrack"]);
    expect(groupGoalsForPage([], {}, NOW)).toEqual([]);
  });
  it("lists snoozed and recently seen goals with the date they come back, others with 0", () => {
    const mind = goal("mind", "onTrack"), water = goal("water", "slipping");
    const store = snoozeGoal(markSeen({}, water, NOW), mind, NOW);
    const rows = groupGoalsForPage([water, mind], store, NOW).flatMap((g) => g.rows);
    expect(rows.find((r) => r.goal.id === "mind").snoozedUntil).toBe(NOW + 7 * DAY_MS);
    expect(rows.find((r) => r.goal.id === "water").snoozedUntil).toBe(0); // slipping ignores snoozes (F-732): no "Hidden from Home" line
    expect(groupGoalsForPage([mind], {}, NOW)[0].rows[0].snoozedUntil).toBe(0);
  });
  it("Show on Home again makes the goal due, and not new", () => {
    const mind = goal("mind", "onTrack");
    const store = unsnoozeGoal(snoozeGoal({}, mind, NOW), mind);
    expect(planDeck([mind], store, NOW).newIds).toEqual([]); // due again, not new (and on track, so not on Home: F-716)
    const slipMind = goal("mind", "slipping");
    expect(planDeck([slipMind], unsnoozeGoal(snoozeGoal({}, slipMind, NOW), slipMind), NOW).ids).toEqual(["mind"]);
    expect(groupGoalsForPage([mind], store, NOW)[0]).toMatchObject({ key: "onTrack" });
    expect(groupGoalsForPage([mind], store, NOW)[0].rows[0].snoozedUntil).toBe(0);
  });
  it("the next check is the earliest return of a non-slipping goal (a slipping one is never hidden)", () => {
    const mind = goal("mind", "onTrack"), water = goal("water", "slipping");
    expect(nextCheck([mind], snoozeGoal({}, mind, NOW), NOW)).toBe("in 7 days");
    expect(nextCheck([mind, water], snoozeGoal(snoozeGoal({}, mind, NOW), water, NOW), NOW)).toBe("in 7 days");
    expect(nextCheck([mind], snoozeGoal({}, mind, NOW - 3 * DAY_MS), NOW)).toBe("in 4 days");
    expect(nextCheck([], {}, NOW)).toBe("tomorrow");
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
    expect(cal([1500, 1400, 1200, 1100])).toMatchObject({ state: "onTrack", sentence: "Calories: under 1,606 kcal a day, you kept under it 4 of 4 logged days" });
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
    expect(cal([1800, 1900, 1500])).toMatchObject({ state: "almost", title: "Under 1,606 kcal a day", result: "1 of 3 days", nudge: "" });
  });
  it("nothing logged: not started, with the one nudge; the old 'Log N more days' text is gone", () => {
    expect(buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1606 }, history: [{ date: back(20), nutrition: { calories: 1500 } }], water: null, mind: null }).goals.find((x) => x.id === "calories")).toBeUndefined();
    const src = readFileSync(`${process.cwd()}/src/utils/goalTracker.js`, "utf8");
    expect(src).not.toMatch(/MIN_TRACKED_DAYS|more \$\{more/);
  });
  it("saturated fat and sugar: the CTO's cases. 1 of 2 days under with an average at the limit is on track; 2 of 2 at 91% is on track", () => {
    const h = [{ date: day(1), nutrition: { calories: 1500, saturatedFat: 20, sugar: 38 } }, { date: day(2), nutrition: { calories: 1500, saturatedFat: 14, sugar: 34 } }];
    const r = buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1600 }, history: h, targets: { saturatedFat: 18, sugar: 40 }, water: null, mind: null });
    expect(r.goals.find((x) => x.id === "saturatedFat")).toMatchObject({ state: "onTrack", result: expect.stringContaining("1 of 2 days"), nudge: "" });
    expect(r.goals.find((x) => x.id === "sugar")).toMatchObject({ state: "onTrack", result: expect.stringContaining("2 of 2 days") });
  });
  it("ratio boundary: 5 of 7 is on track, 4 of 7 slips", () => {
    const five = cal([1500, 1500, 1500, 1500, 1500, 1900, 1900], { today: WED });
    expect(five.state).toBe("onTrack"); // 5 of 6 under, average under the limit
    const four = cal([1500, 1500, 1500, 1500, 2500, 2500, 2500]);
    expect(four.state).toBe("slipping"); // 4 of 6 under, but the average is 14% over the limit (F-723)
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
    expect(sat.sentence).toMatch(/kept under it 2 of the last 3 tracked days/); // the full sentence stays for aria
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
    expect(r.goals.find((g) => g.id === "training")).toMatchObject({ title: "4 sessions a week", result: "2 of 4 done" });
    for (const g of r.goals) { expect(`${g.title} ${g.result}`).not.toMatch(none); }
  });
  it("a slipping training card keeps the one nudge that adds an action", () => {
    expect(trainingCard({ perWeek: 4, doneDays: 1, today: SUN })).toMatchObject({ state: "slipping", nudge: "3 sessions left, only 1 day to go" });
    expect(trainingCard({ perWeek: 3, doneDays: 0, today: new Date(2026, 11, 11, 12) })).toMatchObject({ state: "slipping", nudge: "3 sessions to fit in before Sunday" });
    expect(trainingCard({ perWeek: 4, doneDays: 4, today: SUN })).toMatchObject({ state: "done", nudge: "" });
  });
});

// F-716 (CTO decision after S01 close): the Home deck holds only what needs attention.
describe("F-716 Home deck: only goals that need attention", () => {
  const NOW = Date.UTC(2026, 11, 9, 12);
  const G = (id, state, extra = {}) => ({ id, label: id, state, sentence: id, visual: { type: "dots", days: [] }, ...extra });
  it("excludes on track, done and waiting; includes slipping and a new not-started goal", () => {
    const goals = [G("water", "slipping"), G("weight", "notStarted"), G("mind", "onTrack"), G("health", "done"), G("supp", "waiting")];
    const deck = planDeck(goals, {}, NOW);
    expect(deck.ids).toEqual(["water", "weight"]);
    expect(deck.newIds).toEqual(["water", "weight"]); // the badge counts only cards that are in the deck
    expect(deck.attention).toBe(1);
    expect(deck.caughtUp).toBe(false);
  });
  it("a not-started goal that was already seen is not shown again", () => {
    const g = G("weight", "notStarted");
    expect(planDeck([g], markSeen({}, g, NOW), NOW + 8 * DAY_MS).ids).toEqual([]);
  });
  it("a dose-due nudge stays until it is ticked or snoozed", () => {
    const due = G("supp-due-2026-12-09", "notStarted", { persist: true });
    expect(planDeck([due], markSeen({}, due, NOW), NOW + 1000).ids).toEqual(["supp-due-2026-12-09"]);
  });
  it("nothing needs attention: no cards, caughtUp, and the header counts still count every goal", () => {
    const goals = [G("mind", "onTrack"), G("health", "done"), G("supp", "waiting")];
    expect(planDeck(goals, {}, NOW)).toMatchObject({ ids: [], newIds: [], attention: 0, caughtUp: true });
    expect(summarize(goals)).toMatchObject({ total: 3, good: 2 });
  });
  it("a goal that goes from on track to slipping comes back at once, even right after it was seen", () => {
    const was = G("water", "onTrack"), now = G("water", "slipping");
    const store = markSeen({}, was, NOW);
    expect(planDeck([was], store, NOW + 1000).ids).toEqual([]);
    expect(planDeck([now], store, NOW + 1000).ids).toEqual(["water"]);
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
    expect(limit([900, 900, 1100, 1100]).state).toBe("onTrack"); // exactly half under, average exactly the limit
    expect(limit([700, 700, 1200, 1200, 800, 900, 1100]).state).toBe("onTrack"); // 4 of 7 under (57%), average 942: the CTO's calories card
  });
  it("limit goals: average under but fewer than half the days under is almost (3 of 7 = 43%), until fewer than a third", () => {
    expect(limit([100, 100, 100, 1100, 1100, 1100, 1100]).state).toBe("almost"); // 3 of 7 under, average 671
    expect(limit([0, 0, 1100, 1100, 1100, 1100]).state).toBe("almost"); // exactly a third under
    expect(limit([0, 0, 1100, 1100, 1100, 1100, 1100]).state).toBe("slipping"); // 2 of 7 (29%), even with the average under
  });
  it("limit goals: average over by up to 10% is almost (needs a third of days under), by more is slipping", () => {
    expect(limit([500, 1300, 1400]).state).toBe("almost"); // 6.7% over
    expect(limit([800, 1200, 1300]).state).toBe("almost"); // exactly 10% over
    expect(limit([800, 1200, 1400]).state).toBe("slipping"); // 13% over
  });
  it("limit goals: one huge day among good ones makes the average over: slipping", () => {
    expect(limit([900, 900, 900, 900, 900, 900, 5000]).state).toBe("slipping");
  });
  it("limit goals: unknown days and today are left out; one finished day is judged (F-729)", () => {
    const days = mkDays([["met", 900], ["unknown", null], ["met", 800], ["met", 700]]);
    expect(windowState(days, true, "limit", 1000).state).toBe("onTrack");
    expect(windowState([...days, { date: dd(0), today: true, status: "missed", value: 5000 }], true, "limit", 1000).state).toBe("onTrack");
    expect(windowState(mkDays([["met", 900], ["unknown", null], ["missed", 2000]]), true, "limit", 1000).state).toBe("slipping"); // two finished days, avg 1450
    expect(windowState(mkDays([["unknown", null], ["missed", 2000]]), true, "limit", 1000).state).toBe("almost"); // one finished day
  });
  it("the reason says why the chip is not green", () => {
    const h = [1, 2, 3, 4, 5, 6].map((n) => ({ date: dd(n), nutrition: { calories: n <= 3 ? 1500 : 1800 } }));
    const c = buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1606 }, history: h, water: null, mind: null }).goals.find((x) => x.id === "calories");
    expect(c).toMatchObject({ state: "almost" });
    expect(c.reason).toBe("Average 1,650 kcal, over your limit; over it on 3 of 6 days");
    const ok = buildGoalTracker({ today: WED, profile: {}, intake: { calories: 1606 }, history: h.map((x) => ({ ...x, nutrition: { calories: 1000 } })), water: null, mind: null }).goals.find((x) => x.id === "calories");
    expect(ok).toMatchObject({ state: "onTrack", reason: "" });
  });
  it("training: on track at the pace, almost when one behind and it still fits, slipping when two behind or it cannot fit", () => {
    const FRI = new Date(2026, 11, 11, 12);
    expect(trainingCard({ perWeek: 4, doneDays: 3, today: SUN })).toMatchObject({ state: "almost", nudge: "Almost there: 1 session to fit in today" }); // the CTO's card
    expect(trainingCard({ perWeek: 4, doneDays: 2, today: SUN }).state).toBe("slipping"); // 2 left, 1 day
    expect(trainingCard({ perWeek: 4, doneDays: 4, today: SUN }).state).toBe("done");
    expect(trainingCard({ perWeek: 4, doneDays: 2, today: FRI }).state).toBe("onTrack"); // pace floor(4*5/7)=2
    expect(trainingCard({ perWeek: 4, doneDays: 1, today: FRI })).toMatchObject({ state: "almost", nudge: "Almost there: 3 sessions to fit in before Sunday" }); // 1 behind, 3 left in 3 days
    expect(trainingCard({ perWeek: 4, doneDays: 0, today: FRI }).state).toBe("slipping"); // 2 behind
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
  it("the Home deck never shows an almost goal (only slipping and new); the Goals page lists them in their own group after Needs attention", () => {
    const goals = [G("a", "almost"), G("b", "slipping"), G("c", "onTrack")];
    expect(planDeck(goals, {}, NOW).ids).toEqual(["b"]);
    expect(groupGoalsForPage(goals, {}, NOW).map((g) => g.key).slice(0, 2)).toEqual(["attention", "almost"]);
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

describe("F-732 slipping goals are never hidden from Home", () => {
  const NOW = new Date(2026, 11, 13, 9).getTime();
  const g2 = (id, state, extra = {}) => ({ id, label: id, state, sentence: id, title: id, result: "r", route: "/x", area: id, visual: { type: "dots", days: [] }, streak: 0, ...extra });
  it("the CTO case: Water slipping and snoozed, three almost, the rest on track: the deck shows Water, not 'All caught up'", () => {
    const water = g2("water", "slipping"), others = [g2("a", "almost"), g2("b", "almost"), g2("c", "onTrack")];
    const store = snoozeGoal(markSeen({}, water, NOW), water, NOW);
    const deck = planDeck([water, ...others], store, NOW + 1000);
    expect(deck.ids).toEqual(["water"]);
    expect(deck.caughtUp).toBe(false);
  });
  it("caught up only when no goal is slipping; almost goals alone keep All caught up", () => {
    const goals = [g2("a", "almost"), g2("b", "onTrack")];
    expect(planDeck(goals, {}, NOW).caughtUp).toBe(true);
    for (const n of [1, 2]) expect(planDeck([...goals, ...Array.from({ length: n }, (_, i) => g2(`s${i}`, "slipping"))], {}, NOW).caughtUp).toBe(false);
  });
  it("every slipping goal shows, in the sorted (severity) order, ahead of new ones; snoozed non-slipping goals stay hidden", () => {
    const s1 = g2("s1", "slipping"), s2 = g2("s2", "slipping"), n = g2("n", "notStarted"), hidden = g2("h", "notStarted", { persist: true });
    let store = snoozeGoal({}, s1, NOW); store = snoozeGoal(store, s2, NOW); store = snoozeGoal(store, hidden, NOW);
    expect(planDeck([s1, s2, n, hidden], store, NOW + 1000).ids).toEqual(["s1", "s2", "n"]);
  });
  it("the Goals page shows no 'Hidden from Home' date for a slipping card", () => {
    const w = g2("water", "slipping");
    expect(groupGoalsForPage([w], snoozeGoal({}, w, NOW), NOW)[0].rows[0].snoozedUntil).toBe(0);
  });
});
