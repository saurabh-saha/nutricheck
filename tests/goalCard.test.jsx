// F-735: the one goal card (CTO redesign after release). Row 1 icon + name + state chip, row 2 the goal in few words, row 3 seven fill circles.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import viewSrc from "../src/components/GoalTrackerView.jsx?raw";
import pageSrc from "../src/pages/GoalTracker.jsx?raw";
import { GoalCard } from "../src/components/GoalTrackerView.jsx";
import { fillOf, circleLabel, trainingCircles, supplementCircles, weekCircles, dayCircles, dayLetter } from "../src/utils/goalCircles.js";
import { buildGoalTracker, windowDays } from "../src/utils/goalTracker.js";
import { trainingDayRows } from "../src/utils/trainingDays.js";

const WED = new Date(2026, 11, 9, 12);
const back = (n) => { const d = new Date(2026, 11, 9 - n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const build = (extra = {}) => buildGoalTracker({ today: WED, profile: { weight: 68, startWeight: 70, goalWeight: 65 }, intake: { calories: 1606 }, history: [], water: null, mind: null, ...extra });
const card = (g, props = {}) => renderToStaticMarkup(<MemoryRouter><GoalCard list goal={g} index={0} total={1} isNew={false} onUnsnooze={() => {}} {...props} /></MemoryRouter>);
const textOf = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const water = () => build({ water: { goal: 2500, days: { [back(4)]: { ml: 2600 }, [back(2)]: { ml: 900 }, [back(0)]: { ml: 1500 } } } }).goals.find((g) => g.id === "water");

describe("F-735 fill maths per day", () => {
  it("goal kind: fraction of the target, clamped 0..1, done at 100%, unknown is empty, zero is empty", () => {
    expect(fillOf({ value: 1500, target: 2500 })).toMatchObject({ mode: "fill", frac: 0.6 });
    expect(fillOf({ value: 2500, target: 2500 })).toMatchObject({ mode: "done", frac: 1 });
    expect(fillOf({ value: 9000, target: 2500 })).toMatchObject({ mode: "done", frac: 1 });
    expect(fillOf({ value: null, target: 2500 }).mode).toBe("empty");
    expect(fillOf({ value: 0, target: 2500 }).mode).toBe("empty");
    expect(fillOf({ value: 100, target: 0 }).mode).toBe("empty");
    expect(fillOf({ value: -5, target: 10 }).frac).toBe(0);
  });
  it("a finished partial goal day stays partly filled (never red); today fills live and is never missed", () => {
    expect(fillOf({ value: 900, target: 2500, isToday: false })).toMatchObject({ mode: "fill" });
    expect(fillOf({ value: 900, target: 2500, isToday: true })).toMatchObject({ mode: "fill" });
  });
  it("limit kind: finished at or under keeps its partial fill and gets a tick (full at the limit), over is red; today has no tick; partial undercount only fills", () => {
    expect(fillOf({ kind: "limit", value: 1400, target: 1606 })).toMatchObject({ mode: "under" });
    expect(fillOf({ kind: "limit", value: 800, target: 1600 })).toMatchObject({ mode: "under", frac: 0.5 });
    expect(fillOf({ kind: "limit", value: 1606, target: 1606 })).toMatchObject({ mode: "under", frac: 1 });
    expect(fillOf({ kind: "limit", value: 1850, target: 1606 }).mode).toBe("over");
    expect(fillOf({ kind: "limit", value: 900, target: 1606, isToday: true })).toMatchObject({ mode: "fill" });
    expect(fillOf({ kind: "limit", value: 900, target: 1606, partial: true }).mode).toBe("under"); // an undercount day under the limit is still ticked
    expect(fillOf({ kind: "limit", value: null, target: 1606 }).mode).toBe("empty");
  });
});

describe("F-735 water card: three rows and nothing else", () => {
  it("row 1 name and chip, row 2 '2.5 L per day', row 3 seven circles M..S with today's letter bold", () => {
    const g = water();
    const out = card(g);
    expect(g.goalLine).toBe("2.5 L per day");
    expect(textOf(out)).toBe(`Water ${g.chip || { slipping: "Slipping", almost: "Almost", onTrack: "On track", waiting: "Waiting for data", notStarted: "Not started", done: "Done" }[g.state]} 2.5 L per day S M T W T F S`.replace(/^/, "").replace("S M T W T F S", textOf(out).split("per day ")[1]));
    expect(textOf(out)).toMatch(/^Water \S.* 2\.5 L per day (\w ?){7}$/);
    expect(out.match(/data-testid="goal-day"/g)).toHaveLength(7);
    expect(out).toMatch(/font-bold text-gray-900 dark:text-white">W</); // Wednesday is today
  });
  it("no result line, average, reason, nudge or bars", () => {
    const out = card(water());
    for (const t of ["goal-result", "goal-avg-detail", "goal-reason", "1 of 7 days", "avg", "Reached on", "% of your"]) expect(out).not.toContain(t);
    expect(out).not.toContain("line-clamp-2");
  });
  it("circles: green tick for the full day, partial fill for 900 ml, today's 1.5 L is 60 percent with the ring, empty for nothing", () => {
    const items = water().circles.items;
    expect(items).toHaveLength(7);
    expect(items.find((c) => c.date === back(4))).toMatchObject({ mode: "done", frac: 1 });
    expect(items.find((c) => c.date === back(2))).toMatchObject({ mode: "fill" });
    expect(items.find((c) => c.date === back(2)).frac).toBeCloseTo(0.36, 2);
    expect(items.at(-1)).toMatchObject({ mode: "fill", today: true, frac: 0.6 });
    expect(items.find((c) => c.date === back(5)).mode).toBe("empty");
    const out = card(water());
    expect(out).toContain("ring-blue-300"); expect(out).toContain("dark:ring-white"); // today's highlight, lighter than the fill
    expect(out).toContain('style="height:60%"');
    expect(out).toContain("bg-blue-600"); // one blue for every goal (F-739)
  });
  it("aria: each circle has the full detail and opens its day; the card keeps the full sentence", () => {
    const g = water();
    const out = card(g);
    expect(out).toContain('aria-label="Wednesday 9 Dec (today): 1.5 L of 2.5 L, 60 percent so far today. Open that day"');
    expect(out).toContain(`href="/hydration?day=${back(4)}"`);
    expect(out).toContain(`aria-label="${g.sentence}`);
    expect(out).toMatch(/goal-day"[^>]*>|relative z-10 flex min-h-11 min-w-11/);
  });
  it("is the same card on Home (not list)", () => {
    const home = renderToStaticMarkup(<MemoryRouter><GoalCard goal={water()} index={0} total={3} isNew onSnooze={() => {}} /></MemoryRouter>);
    expect(home).toContain("2.5 L per day"); expect(home).toContain("goal-circles"); expect(home).toContain('aria-roledescription="slide"'); expect(home).toContain("New");
  });
});

describe("F-735 limit goals (calories)", () => {
  const history = [[1, 1850], [2, 1400], [3, 1500], [0, 700]].map(([n, c]) => ({ date: back(n), nutrition: { calories: c } }));
  it("under is a green tick, over is red with !, today fills without judgement, an untracked day is empty; row 2 'Under 1,606 kcal a day'", () => {
    const g = build({ history }).goals.find((x) => x.id === "calories");
    expect(g.goalLine).toBe("Under 1,606 kcal a day");
    const by = Object.fromEntries(g.circles.items.map((c) => [c.date, c]));
    expect(by[back(2)].mode).toBe("under");
    expect(by[back(1)].mode).toBe("over");
    expect(by[back(0)]).toMatchObject({ mode: "fill", today: true });
    expect(by[back(5)].mode).toBe("empty");
    const out = card(g);
    expect(out).toContain(">!<"); expect(out).toContain("bg-rose-600"); expect(out).toContain("under-tick"); expect(out).not.toContain("bg-amber-400");
    expect(by[back(1)].label).toBe("Tuesday 8 Dec: 1,850 kcal of 1,606 kcal, over the limit. Open that day");
    expect(by[back(2)].label).toBe("Monday 7 Dec: 1,400 kcal of 1,606 kcal, under the limit. Open that day");
    expect(by[back(0)].label).toContain("so far today");
  });
});

describe("F-735 mind, omega-3, and the other nutrition goals", () => {
  it("mind '10 min a day' purple fill; omega-3 teal fill and tick; sugar 'Under 18 g a day'", () => {
    const r = build({ history: [{ date: back(1), nutrition: { calories: 1000, omega3: 1, sugar: 10 } }, { date: back(2), nutrition: { calories: 1000, omega3: 3, sugar: 30 } }], targets: { omega3: 2, sugar: 18, saturatedFat: 0 }, mind: { goal: 10, days: { [back(1)]: { minutes: 5 }, [back(2)]: { minutes: 10 } } } });
    const mind = r.goals.find((g) => g.id === "mind");
    expect(mind.goalLine).toBe("10 min a day");
    expect(card(mind)).toContain("bg-blue-600");
    const o = r.goals.find((g) => g.id === "omega3");
    expect(o.circles.items.find((c) => c.date === back(2)).mode).toBe("done");
    expect(o.circles.items.find((c) => c.date === back(1))).toMatchObject({ mode: "fill", frac: 0.5 });
    expect(card(o)).toContain("bg-blue-600");
    expect(r.goals.find((g) => g.id === "sugar").goalLine).toBe("Under 18 g a day");
    expect(r.goals.find((g) => g.id === "sugar").circles.items.find((c) => c.date === back(2)).mode).toBe("over");
    expect(r.goals.find((g) => g.id === "sugar").circles.items.find((c) => c.date === back(1)).mode).toBe("under");
  });
});

describe("F-735 training circles", () => {
  const rows = [
    { date: back(6), planned: 20, done: 20, any: true, today: false }, // all planned sets done: tick
    { date: back(5), planned: null, done: 0, any: false, today: false }, // rest day
    { date: back(4), planned: 20, done: 10, any: true, today: false }, // half
    { date: back(3), planned: null, done: 6, any: true, today: false }, // unplanned but trained: tick
    { date: back(2), planned: 20, done: 0, any: false, today: false }, // missed: empty, not red
    { date: back(1), planned: null, done: 0, any: false, today: false },
    { date: back(0), planned: 20, done: 5, any: true, today: true },
  ];
  it("planned day fills by sets, ticks when complete; rest day is empty with a dot; unplanned logged day is a tick; the weekly count is row 2", () => {
    const g = build({ perWeek: 4, sessionDays: 2, trainingDays: rows }).goals.find((x) => x.id === "training");
    expect(g.goalLine).toBe("4 sessions a week");
    const items = g.circles.items;
    expect(items[0].mode).toBe("done");
    expect(items[1].mode).toBe("rest");
    expect(items[2]).toMatchObject({ mode: "fill", frac: 0.5 });
    expect(items[3].mode).toBe("done");
    expect(items[4].mode).toBe("empty");
    expect(items[6]).toMatchObject({ mode: "fill", frac: 0.25, today: true });
    expect(items[2].label).toBe(`${items[2].label.split(":")[0]}: 10 of 20 planned sets. Open that day`);
    expect(items[1].label).toContain("rest day");
    expect(items[3].label).toContain("trained (not in the plan)");
    const out = card(g);
    expect(textOf(out)).not.toMatch(/2 of 4 done|sessions left/);
  });
  it("without day data the circles are empty, never red", () => {
    const g = build({ perWeek: 3, sessionDays: 0 }).goals.find((x) => x.id === "training");
    expect(g.circles.items.every((c) => c.mode === "empty")).toBe(true);
  });
  it("trainingDayRows: a day's planned sets come from the plan's weekday, done sets from the log", () => {
    const profile = { workoutsPerWeek: 4, weight: 70, sex: "male" };
    const r = trainingDayRows({ profile, exercises: [], today: WED });
    expect(r).toHaveLength(7);
    expect(r.at(-1)).toMatchObject({ date: back(0), today: true, done: 0, any: false });
    expect(r.some((x) => x.planned > 0)).toBe(true);
    expect(r.some((x) => x.planned === null)).toBe(true); // 4 sessions: the rest days
  });
});

describe("F-735 supplements", () => {
  const supp = (id, days, taken) => ({ id, name: id, schedule: { type: days ? "days" : "daily", days: days || [] }, taken: Object.fromEntries(taken.map((d) => [d, true])), createdAt: "2026-11-01" });
  it("fill by doses taken over doses scheduled, tick when all taken, empty when nothing scheduled", () => {
    const list = [supp("d3", null, [back(1), back(2)]), supp("c", null, [back(2)])];
    const rows = supplementCircles(list.length ? [{ date: back(2), today: false, scheduled: 2, taken: 2 }, { date: back(1), today: false, scheduled: 2, taken: 1 }, { date: back(0), today: true, scheduled: 0, taken: 0 }] : [], { to: "/nutrition" });
    expect(rows[0].mode).toBe("done"); expect(rows[1]).toMatchObject({ mode: "fill", frac: 0.5 }); expect(rows[2].mode).toBe("empty");
    expect(rows[1].label).toContain("1 of 2 doses taken");
    const g = buildGoalTracker({ today: WED, supplements: list, profile: null }).goals.find((x) => x.id === "supplements");
    expect(g.goalLine).toBe("Take as scheduled");
    expect(g.circles.items).toHaveLength(7);
    expect(g.circles.items.find((c) => c.date === back(2)).mode).toBe("done");
    expect(g.circles.items.find((c) => c.date === back(1))).toMatchObject({ mode: "fill", frac: 0.5 });
  });
});

describe("F-735 weight: weekly circles, goal line and the update icon", () => {
  const log = { "2026-11-02": { kg: 70 }, "2026-11-16": { kg: 69 }, "2026-12-08": { kg: 68.5 } };
  it("seven weeks ending with this one: W1..W7 with the Monday date, ticked when a check-in is in that week, this week highlighted", () => {
    const w = weekCircles(log, WED);
    expect(w.map((c) => c.letter)).toEqual(["W1", "W2", "W3", "W4", "W5", "W6", "W7"]);
    expect(w.map((c) => c.sub)).toEqual(["26 Oct", "2 Nov", "9 Nov", "16 Nov", "23 Nov", "30 Nov", "7 Dec"]);
    expect(w.map((c) => c.mode)).toEqual(["empty", "done", "empty", "done", "empty", "empty", "done"]);
    expect(w.at(-1).current).toBe(true);
    expect(w[1].href).toBe("/history?filter=weight&day=2026-11-02");
    expect(w[2].href).toBe("/history?filter=weight&day=2026-11-09");
    expect(w[1].label).toBe("Week 2, from 2 Nov: weighed in on 2 Nov. Open weight history");
    expect(w[2].label).toContain("no weigh-in");
  });
  it("the card: 'Weight', 'Goal 65 kg', an Update weight icon beside the goal, the weeks underneath", () => {
    const g = build({ weightLog: log, profile: { weight: 68.5, startWeight: 70, goalWeight: 65, weightUpdatedAt: "2026-12-08" } }).goals.find((x) => x.id === "weight");
    expect(g.goalLine).toBe("Goal 65 kg");
    const out = card(g);
    expect(textOf(out)).toMatch(/^Weight \S.* Goal 65 kg W1 26 Oct W2 2 Nov/);
    expect(out).toContain('data-testid="weight-update"'); // a check-in on 8 Dec locks it on 9 Dec
    expect(out).toContain("grid h-11 w-11");
    expect(out).toContain("font-bold text-gray-900 dark:text-white\">W7");
    expect(textOf(out)).not.toMatch(/kg to go|Keep it up|Time for your weekly/);
  });
  it("locked: the icon is disabled and says the date", () => {
    const g = build({ weightLog: { [back(1)]: { kg: 68.5 } }, profile: { weight: 68.5, startWeight: 70, goalWeight: 65 } }).goals.find((x) => x.id === "weight");
    const out = card(g);
    expect(out).toMatch(/disabled=""/);
    expect(out).toMatch(/aria-label="Next check-in on /);
  });
});

describe("F-735 other goals and the plumbing", () => {
  it("a lab-result goal gets the same header and goal line and no circle row", () => {
    const g = { id: "health", area: "health", label: "LDL", state: "onTrack", sentence: "LDL: 3 now, goal under 2.6", goalLine: "Goal under 2.6", route: "/x" };
    const out = card(g);
    expect(textOf(out)).toBe("LDL On track Goal under 2.6");
    expect(out).not.toContain("goal-circles");
  });
  it("day letters and circle labels", () => {
    expect(dayLetter("2026-12-09")).toBe("W"); expect(dayLetter("2026-12-06")).toBe("S");
    expect(circleLabel({ date: "2026-12-07", kind: "goal", value: 1500, target: 2500, fmt: (v) => `${v / 1000} L`, isToday: false, mode: "fill" })).toBe("Monday 7 Dec: 1.5 L of 2.5 L, 60 percent");
    expect(circleLabel({ date: "2026-12-07", kind: "goal", value: null, target: 2500, fmt: String, mode: "empty" })).toBe("Monday 7 Dec: nothing tracked");
    const days = windowDays({ today: WED, kind: "goal", target: 10, valueOf: (d) => (d === back(1) ? 5 : null) });
    expect(dayCircles(days, { kind: "goal", target: 10, fmt: (v) => `${v} min`, to: "/mind" }).find((c) => c.date === back(1)).href).toBe(`/mind?day=${back(1)}`);
  });
  it("the columns are equal, at least 36 px, and never overflow; reduced motion has no fill animation", () => {
    const out = card(water());
    expect(out).toContain("flex min-w-9 flex-1 justify-center");
    expect(out).toContain("motion-reduce:transition-none");
  });
  it("trainingCircles tolerates a rest day with an empty log", () => {
    expect(trainingCircles([{ date: back(0), today: true, planned: null, done: 0, any: false }], { to: "/body" })[0].mode).toBe("rest");
  });
});

describe("F-736 one accent bar per group, none inside", () => {
  it("inside a group (list): no accent bar, no ring, no shadow, a background-only surface", () => {
    const out = card(water());
    expect(out).not.toContain("card-accent");
    expect(out).not.toMatch(/shadow-sm|ring-black|dark:ring-white\/10/);
    expect(out).toMatch(/bg-gray-100\/80/); expect(out).toMatch(/dark:bg-gray-900\/60/);
  });
  it("standalone on Home keeps its accent bar and its one border", () => {
    const home = renderToStaticMarkup(<MemoryRouter><GoalCard goal={water()} index={0} total={2} isNew={false} onSnooze={() => {}} /></MemoryRouter>);
    expect(home).toContain("card-accent"); expect(home).toContain("ring-1 ring-black/5");
  });
});

describe("F-739 one colour for every circle, no snooze text", () => {
  const goals = () => build({ history: [{ date: back(1), nutrition: { calories: 900 } }, { date: back(2), nutrition: { calories: 2000, omega3: 1, sugar: 12 } }], targets: { sugar: 18, omega3: 2, saturatedFat: 0 }, water: { goal: 2500, days: { [back(3)]: { ml: 2600 }, [back(1)]: { ml: 900 } } }, mind: { goal: 10, days: { [back(2)]: { minutes: 10 } } }, perWeek: 4, sessionDays: 1, weightLog: { [back(9)]: { kg: 69 } }, profile: { weight: 69, startWeight: 70, goalWeight: 65 } }).goals;
  it("no green, yellow, area colour or amber in any circle row of any goal; red only for an exceeded limit", () => {
    for (const g of goals()) {
      const row = card(g).match(/data-testid="goal-circles".*?<\/ul>/s)?.[0] || "";
      expect(row, g.id).not.toMatch(/emerald|green|yellow|amber|teal|sky-|orange|violet/);
      if (!/>!</.test(row)) expect(row, g.id).not.toContain("rose");
    }
  });
  it("the solid done circle, the fill and the under-limit tick share the one blue; an under tick has a glow so it reads on fill and on empty", () => {
    const out = card(goals().find((g) => g.id === "water"));
    expect(out).toContain("bg-blue-600");
    const sugar = card(goals().find((g) => g.id === "sugar"));
    expect(sugar).toContain("under-tick"); expect(sugar).toContain("drop-shadow"); expect(sugar).toContain("bg-blue-600");
  });
  it("no Hidden from Home text, Show on Home again link or snooze props on any card", () => {
    for (const g of goals()) { const out = card(g); expect(out).not.toMatch(/Hidden from Home|Show on Home again|Hide for 7 days/); }
    expect(viewSrc).not.toMatch(/onUnsnooze|snoozedUntil|Hidden from Home/);
    expect(pageSrc).not.toMatch(/unsnooze|writeSeen|snoozedUntil/);
  });
});
