import { describe, it, expect } from "vitest";
import { foodToday, lastDaysLogged, plannerToday, plannerDays, orderWidgets } from "../src/utils/homeSummary.js";

describe("foodToday", () => {
  it("counts calories left and the percent of the goal", () => {
    expect(foodToday({ calories: 600.4 }, { calories: 2000 })).toMatchObject({ eaten: 600, goal: 2000, left: 1400, over: 0, pct: 30, empty: false });
  });
  it("reports over the goal and caps the bar at 100", () => {
    expect(foodToday({ calories: 2500 }, { calories: 2000 })).toMatchObject({ left: 0, over: 500, pct: 100 });
  });
  it("is empty with nothing logged and survives missing data", () => {
    expect(foodToday({ calories: 0 }, { calories: 2000 }).empty).toBe(true);
    expect(foodToday(null, null)).toMatchObject({ eaten: 0, goal: 0, pct: 0, empty: true });
  });
});

describe("lastDaysLogged", () => {
  it("lists n days ending today with the logged ones marked", () => {
    const days = lastDaysLogged(["2026-12-06", "2026-12-04"], new Date(2026, 11, 6), 7);
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe("2026-11-30");
    expect(days[6]).toEqual({ date: "2026-12-06", logged: true });
    expect(days.filter((d) => d.logged).map((d) => d.date)).toEqual(["2026-12-04", "2026-12-06"]);
  });
});

describe("plannerToday", () => {
  const plan = { sessions: [{ name: "Push" }, { name: "Pull" }, { name: "Legs" }, { name: "Upper" }] }; // Mon Tue Thu Fri
  it("names today's workout on a training day", () => {
    expect(plannerToday(plan, null, new Date(2026, 11, 7))).toEqual({ perWeek: 4, today: "Push", next: null, index: 0 }); // Mon
  });
  it("points at the next one on a rest day", () => {
    expect(plannerToday(plan, null, new Date(2026, 11, 9))).toEqual({ perWeek: 4, today: null, next: { day: "Thu", name: "Legs" }, index: null }); // Wed
  });
  it("handles no plan", () => {
    expect(plannerToday(null)).toEqual({ perWeek: 0, today: null, next: null, index: null });
  });
  it("lists the weekdays", () => {
    expect(plannerDays(plan, null, new Date(2026, 11, 7))).toEqual(["Mon", "Tue", "Thu", "Fri"]);
  });
});

describe("orderWidgets", () => {
  it("sorts by order and keeps registry order for ties", () => {
    const list = [{ id: "a", order: 20 }, { id: "b" }, { id: "c", order: 10 }, { id: "d", order: 20 }];
    expect(orderWidgets(list).map((w) => w.id)).toEqual(["c", "a", "d", "b"]);
  });
});

import { plannedCardKeys, loggedSetsFor } from "../src/utils/planDisplay.js";
describe("plan rows show their own sets", () => {
  const session = { exercises: [{ id: "shoulder-press" }, { id: "lat-pulldown" }] };
  const cards = [
    { key: "d|shoulder-press", exerciseId: "shoulder-press", kind: "reps", sets: [{ reps: 12, kg: 15 }, { reps: 12, kg: 15 }] },
    { key: "d|plank", exerciseId: "plank", kind: "reps", sets: [{ reps: 1, kg: 0 }] },
  ];
  it("marks the cards that belong to the plan", () => {
    expect([...plannedCardKeys(session, cards)]).toEqual(["d|shoulder-press"]);
    expect(plannedCardKeys(null, cards).size).toBe(0);
  });
  it("lists the sets done for a planned exercise", () => {
    expect(loggedSetsFor({ id: "shoulder-press" }, cards)).toHaveLength(2);
    expect(loggedSetsFor({ id: "lat-pulldown" }, cards)).toEqual([]);
  });
});

import { pickTodayIndex } from "../src/utils/todayWorkout.js";
describe("pickTodayIndex", () => {
  const plan = { sessions: [{ exercises: [{ id: "a" }] }, { exercises: [{ id: "b" }] }, { exercises: [{ id: "c" }] }] };
  const monday = new Date(2026, 11, 7), wednesday = new Date(2026, 11, 9);
  it("follows what you've started", () => {
    expect(pickTodayIndex({ plan, dayExercises: [{ exerciseId: "b" }], exercises: [], schedule: { Mon: 0 }, today: monday, todayYmd: "2026-12-07" })).toBe(1);
  });
  it("uses the plan's day for the weekday", () => {
    expect(pickTodayIndex({ plan, dayExercises: [], exercises: [], schedule: { Mon: 2 }, today: monday, todayYmd: "2026-12-07" })).toBe(2);
  });
  it("on a rest day takes the next one not done this week", () => {
    const done = [{ date: "2026-12-07", exerciseId: "a" }];
    expect(pickTodayIndex({ plan, dayExercises: [], exercises: done, schedule: { Mon: 0 }, today: wednesday, todayYmd: "2026-12-09" })).toBe(1);
  });
});

import { hydrationReview, mindReview, nutritionReview, bodyReview } from "../src/utils/homeSummary.js";
describe("weekly review", () => {
  const today = new Date(2026, 11, 9); // Wed
  it("hydration: goal days and average", () => {
    const days = { "2026-12-09": { ml: 2000 }, "2026-12-08": { ml: 2200 }, "2026-12-07": { ml: 1000 } };
    const r = hydrationReview(days, 2000, today);
    expect(r.text).toMatch(/Reached your goal on 2 of 7 days/);
    expect(r.verdict).toBe("low");
    expect(hydrationReview({}, 2000, today).verdict).toBe("none");
  });
  it("mind: days on goal and minutes", () => {
    const days = Object.fromEntries([9, 8, 7, 6, 5].map((d) => [`2026-12-0${d}`, { minutes: 10 }]));
    expect(mindReview(days, 10, today)).toEqual({ verdict: "good", text: "Meditated on 5 of 7 days · 50 min in all" });
    expect(mindReview({}, 10, today).verdict).toBe("none");
  });
  it("nutrition: days logged and the average against the goal", () => {
    const h = [{ date: "2026-12-09", nutrition: { calories: 1000 } }, { date: "2026-12-09", nutrition: { calories: 1000 } }, { date: "2026-12-01", nutrition: { calories: 9999 } }];
    const r = nutritionReview(h, 2000, today);
    expect(r.text).toBe("Logged on 1 of 7 days. Log more meals to see how you're doing.");
    expect(r.verdict).toBe("low"); // only one day logged
    expect(nutritionReview([], 2000, today).verdict).toBe("none");
  });
  it("body: names the parts that are behind", () => {
    const plan = { days: { chest: 2, back: 2 }, weeklySets: { chest: 8, back: 8 } };
    const r = bodyReview(plan, { chest: { sets: 8 }, back: { sets: 0 } }, new Date(2026, 11, 11)); // Fri
    expect(r.verdict).toBe("low");
    expect(r.text).toBe("8 of 16 sets done · Back to catch up");
    expect(bodyReview(null, {}).verdict).toBe("none");
  });
});

import { daySeries } from "../src/utils/homeSummary.js";
describe("daySeries", () => {
  it("is n days oldest first, zero where nothing was logged", () => {
    const s = daySeries({ "2026-12-09": { ml: 500 }, "2026-12-07": { ml: 250 } }, "ml", new Date(2026, 11, 9), 4);
    expect(s).toEqual([{ date: "2026-12-06", value: 0 }, { date: "2026-12-07", value: 250 }, { date: "2026-12-08", value: 0 }, { date: "2026-12-09", value: 500 }]);
  });
});

describe("review wording", () => {
  const today = new Date(2026, 11, 9);
  it("says how the food is going once enough days are logged", () => {
    const h = [5, 6, 7, 8, 9].map((d) => ({ date: `2026-12-0${d}`, nutrition: { calories: 1950 } }));
    expect(nutritionReview(h, 2000, today)).toEqual({ verdict: "good", text: "Logged on 5 of 7 days · about 1,950 kcal a day, right on target" });
  });
  it("shortens a long list of body parts", () => {
    const plan = { days: { chest: 1, back: 1, legs: 1, arms: 1 }, weeklySets: { chest: 8, back: 8, legs: 8, arms: 8 } };
    expect(bodyReview(plan, { chest: { sets: 1 } }, new Date(2026, 11, 13)).text).toBe("1 of 32 sets done · Chest, Back and 2 more to catch up");
  });
});

import { sparkFor, kcalByDay } from "../src/utils/homeSummary.js";
describe("sparkFor", () => {
  const today = new Date(2026, 11, 9);
  it("hydration: seven values and days on goal", () => {
    const s = sparkFor("hydration", { today, days: { "2026-12-09": { ml: 2000 }, "2026-12-08": { ml: 500 } }, field: "ml", goal: 2000 });
    expect(s.values).toEqual([0, 0, 0, 0, 0, 500, 2000]);
    expect(s).toMatchObject({ stat: "1/7", label: "days on goal", goal: 2000 });
  });
  it("nutrition: kcal a day and days logged", () => {
    const history = [{ date: "2026-12-09", nutrition: { calories: 300 } }, { date: "2026-12-09", nutrition: { calories: 200 } }];
    expect(kcalByDay(history)["2026-12-09"].kcal).toBe(500);
    const s = sparkFor("nutrition", { today, history, field: "kcal", goal: 2000 });
    expect(s.values[6]).toBe(500);
    expect(s).toMatchObject({ stat: "1/7", label: "days logged" });
  });
  it("body: sets done of planned this week", () => {
    const plan = { days: { chest: 2 }, weeklySets: { chest: 8 } };
    expect(sparkFor("body", { today, days: { "2026-12-09": { sets: 3 } }, plan, week: { chest: { sets: 3 } } })).toMatchObject({ stat: "3/8", label: "sets done" });
  });
});

import { goalStreak } from "../src/utils/homeSummary.js";
describe("goalStreak", () => {
  const today = new Date(2026, 11, 9);
  const days = { "2026-12-09": { ml: 2100 }, "2026-12-08": { ml: 2000 }, "2026-12-07": { ml: 2500 }, "2026-12-05": { ml: 3000 } };
  it("counts the days in a row the goal was met, ending today", () => {
    expect(goalStreak(days, "ml", 2000, today)).toBe(3);
  });
  it("does not break when today is not met yet", () => {
    expect(goalStreak({ ...days, "2026-12-09": { ml: 100 } }, "ml", 2000, today)).toBe(2);
  });
  it("is 0 with nothing logged, and counts any amount when there is no goal", () => {
    expect(goalStreak({}, "ml", 2000, today)).toBe(0);
    expect(goalStreak({ "2026-12-09": { ml: 1 } }, "ml", 0, today)).toBe(1);
  });
});

import { weekRange } from "../src/utils/homeSummary.js";
describe("weekRange", () => {
  it("shows the first and last of the 7 days", () => {
    expect(weekRange(new Date(2026, 11, 7))).toBe("1 – 7 Dec");
  });
  it("names both months when the week crosses one", () => {
    expect(weekRange(new Date(2026, 11, 3))).toBe("27 Nov – 3 Dec");
  });
});
