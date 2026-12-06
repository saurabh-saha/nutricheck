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
