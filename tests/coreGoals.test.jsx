// F-751: the nine core goals are tracked for everyone who finished goal setup; Not started goals are out of the score.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import GoalHero from "../src/components/GoalHero.jsx";
import { buildGoalTracker, goalScore, heroLines, heroLabel, scoreBreakdown, groupGoalsForPage } from "../src/utils/goalTracker.js";
import { GOAL_WEIGHT_PATH } from "../src/routes.js";
import { makeSnapshot } from "../src/utils/goalScoreLog.js";

const TODAY = new Date(2026, 11, 9, 12);
const key = (n) => { const d = new Date(2026, 11, 9 - n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ORDER = ["water", "training", "mind", "calories", "weight", "supplements", "sugar", "saturatedFat", "omega3"];
// a brand-new person: onboarding done (recommended intake + the extra targets exist), nothing logged, no plan, no goal weight, no supplements
const fresh = (extra = {}) => buildGoalTracker({ today: TODAY, core: true, profile: { weight: 70 }, intake: { calories: 2000 }, history: [], water: { days: {}, goal: 2500 }, mind: { days: {}, goal: 10 }, perWeek: 0, healthRows: [], targets: { sugar: 40, saturatedFat: 18, omega3: 1.6 }, supplements: [], ...extra });

describe("F-751 the nine core goals", () => {
  it("a brand-new person (nothing logged) gets exactly the nine cards, all Not started, in the fixed order, with a goal line and empty circles", () => {
    const { goals, summary } = fresh();
    expect(goals).toHaveLength(9);
    expect(goals.map((g) => g.id)).toEqual(ORDER);
    expect(goals.every((g) => g.state === "notStarted")).toBe(true);
    expect(goals.every((g) => g.goalLine && g.circles?.items?.length === 7)).toBe(true);
    expect(goals.every((g) => g.circles.items.every((c) => c.mode === "empty" || c.mode === "rest"))).toBe(true);
    expect(summary.scored).toBe(9); expect(summary.total).toBe(9); // Not started goals count 0 in the total (F-758)
    expect(goalScore(goals)).toMatchObject({ score: 0, total: 9, notStarted: 9 });
  });
  it("defaults: the targets, the default water and mind goals and the calorie goal show as the goal lines", () => {
    const by = Object.fromEntries(fresh().goals.map((g) => [g.id, g]));
    expect(by.water.goalLine).toBe("2.5 L per day"); expect(by.mind.goalLine).toBe("10 min a day"); expect(by.calories.goalLine).toBe("Under 2,000 kcal a day");
    expect(by.sugar.goalLine).toBe("Under 40 g a day"); expect(by.saturatedFat.goalLine).toBe("Under 18 g a day"); expect(by.omega3.goalLine).toBe("1.6 g a day");
  });
  it("things only the person can give become honest setup cards: Set a goal weight, Add a supplement, Set a training plan, each opening its place", () => {
    const by = Object.fromEntries(fresh().goals.map((g) => [g.id, g]));
    expect(by.weight).toMatchObject({ goalLine: "Set a goal weight", state: "notStarted", route: GOAL_WEIGHT_PATH });
    expect(by.supplements).toMatchObject({ goalLine: "Add a supplement", route: "/health" });
    expect(by.training).toMatchObject({ goalLine: "Set a training plan", route: "/body/goals" });
    const { goals } = fresh({ profile: { weight: 70, goalWeight: 65, startWeight: 70 }, perWeek: 3 });
    expect(goals.find((g) => g.id === "weight").goalLine).toBe("Goal 65 kg");
    expect(goals.find((g) => g.id === "training").goalLine).toBe("3 sessions a week");
  });
  it("some data: Not started goals stay in the score as 0 (F-758): 1 on track of nine is 1.1 out of 10", () => {
    const days = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [key(n), { ml: 2500 }]));
    const { goals, summary } = fresh({ water: { days, goal: 2500 } });
    expect(goals.find((g) => g.id === "water").state).toBe("onTrack");
    expect(goals.filter((g) => g.state === "notStarted")).toHaveLength(8);
    expect(summary).toMatchObject({ scored: 9, score: 1 });
    expect(heroLabel(summary)).toBe("Goal score 1.1 out of 10: 1 on track, 8 not started");
  });
  it("hero: a new person sees 0 out of 10, the sentence 'Log today to start your goals', and a grey 'not started' legend item", () => {
    const { summary } = fresh();
    expect(heroLabel(summary)).toBe("Goal score 0 out of 10: 0 on track, 9 not started");
    expect(heroLines(summary).lines).toEqual(["Log today to start your goals"]);
    const html = renderToStaticMarkup(<MemoryRouter><GoalHero summary={summary} /></MemoryRouter>);
    expect(html).toMatch(/hero-number"[^>]*>0</); expect(html).toContain("hero-of-ten"); expect(html).toMatch(/9 not started/);
    const some = renderToStaticMarkup(<MemoryRouter><GoalHero summary={fresh({ water: { days: { [key(1)]: { ml: 2500 }, [key(2)]: { ml: 2500 } }, goal: 2500 } }).summary} /></MemoryRouter>);
    expect(some).toMatch(/8 not started/);
  });
  it("breakdown: Not started goals are listed with 0 points and are in the total (F-758)", () => {
    const days = Object.fromEntries([1, 2, 3].map((n) => [key(n), { ml: 2500 }]));
    const b = scoreBreakdown(fresh({ water: { days, goal: 2500 } }).goals);
    expect(b.total).toBe(9); expect(b.out10).toBe(1.1); expect(b.rows.at(-1).id).toBe("water"); // on track goes after the 0-point ones
    expect(b.rows.slice(0, -1).every((r) => r.state === "notStarted" && r.points === 0)).toBe(true);
    const none = scoreBreakdown(fresh().goals);
    expect(none).toMatchObject({ total: 9, out10: 0 }); expect(none.tip).toMatchObject({ id: "water", from: "notStarted", gain: 1.1 }); // starting water is +1 point of nine
  });
  it("lab-result goals stay extra: none without a report, one extra card on top of the nine with one", () => {
    expect(fresh().goals.some((g) => g.area === "health")).toBe(false);
    const rows = [{ key: "ldl", marker: { name: "LDL", unit: "mg/dL" }, goal: 100, progress: { baseline: 160, latest: 140, goal: 100, pct: 33, reached: false, dir: "down", reports: 2, trend: "better" }, gap: 40 }];
    const g = fresh({ healthRows: rows }).goals;
    expect(g).toHaveLength(10); expect(g.filter((x) => x.area === "health")).toHaveLength(1);
  });
  it("the Goals page puts Not started cards in a group at the end", () => {
    expect(groupGoalsForPage(fresh().goals).map((g) => g.key)).toEqual(["notStarted"]);
    const days = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [key(n), { ml: 2500 }]));
    expect(groupGoalsForPage(fresh({ water: { days, goal: 2500 } }).goals).map((g) => g.key)).toEqual(["onTrack", "notStarted"]);
  });
  it("snapshots keep every state, with every goal in the total (F-758)", () => {
    const days = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [key(n), { ml: 2500 }]));
    const snap = makeSnapshot({ goals: fresh({ water: { days, goal: 2500 } }).goals, date: "2026-12-09", now: 1 });
    expect(snap).toMatchObject({ score: 1, total: 9 });
    expect(Object.values(snap.perGoal).filter((s) => s === "notStarted")).toHaveLength(8);
  });
  it("without the core flag the old behaviour (no data, no card) is unchanged for callers that do not set it", () => {
    expect(buildGoalTracker({ today: TODAY, profile: { weight: 70 }, intake: { calories: 2000 }, history: [], water: { days: {}, goal: 2500 }, mind: { days: {}, goal: 10 }, targets: { sugar: 40, saturatedFat: 18, omega3: 1.6 } }).goals).toHaveLength(0);
  });
});
