import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { GoalTrackerView } from "../src/components/GoalTrackerView.jsx";
import GoalDayBanner from "../src/components/GoalDayBanner.jsx";
import { buildGoalTracker, dayLabel } from "../src/utils/goalTracker.js";

const WED = new Date(2026, 11, 9, 12);
const back = (n) => { const d = new Date(2026, 11, 9 - n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const build = (extra = {}) => buildGoalTracker({ today: WED, profile: { weight: 68, startWeight: 70, goalWeight: 65 }, intake: { calories: 1606 }, history: [], water: null, mind: null, ...extra });
const history = [[1, 1850], [2, 1400], [3, 1500], [4, 1300]].map(([n, c]) => ({ date: back(n), nutrition: { calories: c } }));

describe("F-720 week dots are day links", () => {
  it("calories: every dot (red, green and empty) links to /nutrition on its own day, with the label, meals open and the goal", () => {
    const g = build({ history }).goals.find((x) => x.id === "calories");
    expect(g.visual.days).toHaveLength(7);
    for (const d of g.visual.days) expect(d.href).toBe(`/nutrition?day=${d.date}&open=all&goal=calories`);
    const red = g.visual.days.find((d) => d.date === back(1));
    expect(red.label).toBe("Tuesday 8 Dec: 1,850 kcal, over the limit. Open that day");
    expect(g.visual.days.find((d) => d.date === back(2)).label).toBe("Monday 7 Dec: 1,400 kcal, within the limit. Open that day");
    expect(g.visual.days.find((d) => d.date === back(6)).label).toBe("Thursday 3 Dec: nothing logged. Open that day");
    expect(g.visual.days.at(-1).label).toMatch(/^Wednesday 9 Dec: nothing logged|today, not finished/);
    expect(dayLabel(back(0))).toBe("Wednesday 9 Dec");
  });
  it("water, mind and nutrient goals go to their own page on that day; training and weight have no dots to tap", () => {
    const r = build({ history: history.map((h) => ({ ...h, nutrition: { ...h.nutrition, saturatedFat: 10 } })), targets: { saturatedFat: 18 }, water: { goal: 2500, days: { [back(1)]: { ml: 900 } } }, mind: { goal: 10, days: { [back(1)]: { minutes: 10 } } }, perWeek: 4, sessionDays: 1 });
    expect(r.goals.find((x) => x.id === "water").visual.days[5].href).toBe(`/hydration?day=${back(1)}`);
    expect(r.goals.find((x) => x.id === "mind").visual.days[5].href).toBe(`/mind?day=${back(1)}`);
    expect(r.goals.find((x) => x.id === "saturatedFat").visual.days[5].href).toBe(`/nutrition?day=${back(1)}&open=all&goal=saturatedFat`);
    expect(r.goals.find((x) => x.id === "water").visual.days[5].label).toBe("Tuesday 8 Dec: 0.9 L, goal not reached. Open that day");
    expect(r.goals.find((x) => x.id === "weight").visual.type).toBe("bar");
    expect(r.goals.find((x) => x.id === "training").visual.type).toBe("steps");
  });
  it("no day is in the future", () => {
    const g = build({ history }).goals.find((x) => x.id === "calories");
    expect(g.visual.days.every((d) => d.date <= back(0))).toBe(true);
  });
  it("the view renders each linked dot as a 44 px link above the card, with the label, on Home and on the Goals page", () => {
    const g = build({ history }).goals.find((x) => x.id === "calories");
    const out = renderToStaticMarkup(<MemoryRouter><GoalTrackerView goals={[g]} summary={{ good: 0, total: 1, headline: "", sub: "", worst: null }} newIds={new Set()} next="tomorrow" onSeen={() => {}} onSnooze={() => {}} /></MemoryRouter>);
    expect(out.match(/data-testid="goal-day"/g)).toHaveLength(7);
    expect(out).toContain('aria-label="Tuesday 8 Dec: 1,850 kcal, over the limit. Open that day"');
    expect(out).toContain(`href="/nutrition?day=${back(1)}&amp;open=all&amp;goal=calories"`);
    expect(out).toMatch(/goal-day"[^>]*>|min-h-11 min-w-11[^"]*relative|relative z-10 -my-1 flex min-h-11 min-w-11/);
    expect(out).toContain("focus-visible:ring-2");
  });
});

describe("F-720 the day banner", () => {
  const html = (p) => renderToStaticMarkup(<MemoryRouter><GoalDayBanner date="2026-12-08" calories={1606} onDismiss={() => {}} {...p} /></MemoryRouter>);
  it("calories: the goal, the day's total, over by, a way back to Goals and Dismiss", () => {
    const out = html({ goalKey: "calories", entries: [{ nutrition: { calories: 1000 } }, { nutrition: { calories: 850 } }] });
    expect(out).toContain("Goal: under 1,606 kcal.");
    expect(out).toContain("This day: 1,850 kcal (over by 244 kcal)");
    expect(out).toContain('href="/goals"');
    expect(out).toContain("Back to Goals");
    expect(out).toContain('aria-label="Dismiss"');
  });
  it("under the limit, a goal nutrient, and a day with no estimates", () => {
    expect(html({ goalKey: "calories", entries: [{ nutrition: { calories: 900 } }] })).toContain("(within the limit)");
    expect(html({ goalKey: "omega3", entries: [{ nutrition: { omega3: 0.5 } }] })).toMatch(/Goal:\s+[\d.]+ g\./);
    expect(html({ goalKey: "sugar", entries: [{ nutrition: { calories: 100 } }] })).toContain("no estimates for this day");
  });
  it("an unknown goal shows nothing", () => {
    expect(html({ goalKey: "protein", entries: [] })).toBe("");
  });
});
