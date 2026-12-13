/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { cleanSupplement } from "../../src/utils/health/supplements.js";
import { doseHistory, groupByDay } from "../../src/utils/health/supplementTracker.js";
import { ROUTES, HISTORY_FILTERS, historyPath, historyFilterFrom } from "../../src/routes.js";
import { FOOD_SUPPLEMENTS_PATH, HISTORY_SUPPLEMENTS_PATH } from "../../src/utils/health/routes.js";
import { COPY, allCopy } from "../../src/utils/health/copy.js";

const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
const made = new Date("2026-01-01T00:00:00").getTime();
const mk = (id, name, schedule, taken) => ({ id, ...cleanSupplement({ name, nutrient: "vitaminD", dose: { amount: 1000, unit: "IU" }, schedule, taken, createdAt: made }) });
// 2026-12-09 is a Wednesday; weekly Tuesday.
const daily = mk("a", "vit d", { type: "daily" }, { "2026-12-09": "08:15", "2026-12-08": "21:00", "2026-12-07": true });
const weekly = mk("b", "Omega", { type: "weekly", days: [2] }, { "2026-12-08": "09:00", "2026-12-09": "10:30" }); // Tue scheduled, Wed extra

describe("the dose history", () => {
  it("lists every dose, newest first, with name, time and Scheduled or Extra", () => {
    const h = doseHistory([daily, weekly]);
    expect(h.map((d) => `${d.date} ${d.name}`)).toEqual(["2026-12-09 Omega", "2026-12-09 Vit d", "2026-12-08 Vit d", "2026-12-08 Omega", "2026-12-07 Vit d"]);
    expect(h[0]).toMatchObject({ at: "10:30", scheduled: false }); // Wednesday is not a weekly Tuesday dose: Extra
    expect(h[3]).toMatchObject({ at: "09:00", scheduled: true }); // Tuesday is the weekly day: Scheduled
    expect(h.at(-1).at).toBeNull(); // an older tick without a time
  });
  it("groups by day and searches by name", () => {
    const days = groupByDay(doseHistory([daily, weekly]));
    expect(days.map((d) => [d.date, d.doses.length])).toEqual([["2026-12-09", 2], ["2026-12-08", 2], ["2026-12-07", 1]]);
    expect(doseHistory([daily, weekly], "OMEG")).toHaveLength(2);
    expect(doseHistory([daily, weekly], "zzz")).toEqual([]);
    expect(doseHistory([], "")).toEqual([]);
    expect(groupByDay([])).toEqual([]);
  });
});

describe("the Supplements area in History", () => {
  it("is a filter, built through the routes helper", () => {
    expect(HISTORY_FILTERS).toContain("supplements");
    expect(historyPath("supplements")).toBe("/history?filter=supplements");
    expect(HISTORY_SUPPLEMENTS_PATH).toBe("/history?filter=supplements");
    expect(historyFilterFrom(new URLSearchParams("filter=supplements"))).toBe("supplements");
    expect(FOOD_SUPPLEMENTS_PATH).toBe(`${ROUTES.food}#supplements`);
  });
  it("History renders it, the switcher lists it with the pill icon, and docs/routes.md names it", () => {
    expect(read("src/pages/History.jsx")).toMatch(/filter === "supplements"\) return <SupplementHistory/);
    expect(read("src/components/AreaSwitcher.jsx")).toMatch(/value: "supplements", label: "Supplements", icon: Pill/);
    expect(read("docs/routes.md")).toMatch(/supplements/);
  });
  it("the list has search, a delete with a confirm, an empty state that links to Food, a guest state and no advice text", () => {
    const src = read("src/components/health/SupplementHistory.jsx");
    expect(src).toMatch(/<HistoryToolbar/); // the shared toolbar holds the type="search" box
    expect(src).toMatch(/window\.confirm/);
    expect(src).toMatch(/sup\.tick\(d\.supp, d\.date, false\)/);
    expect(src).toMatch(/COPY\.history\.empty/);
    expect(src).toMatch(/FOOD_SUPPLEMENTS_PATH/);
    expect(src).toMatch(/GuestBanner/);
    expect(src).toMatch(/COPY\.history\.scheduled/);
    for (const t of Object.values(COPY.history)) expect(/should|must|too much|bad|fail|catch up/i.test(t), t).toBe(false);
    expect(allCopy().some((t) => t === COPY.history.empty)).toBe(true);
  });
});

describe("one supplement icon everywhere, and add/edit only on Food", () => {
  it("the pill icon: Nutrition card header, History area, Food row, goal cards and the nudge", () => {
    const badge = read("src/components/AreaBadge.jsx");
    expect(badge).toMatch(/supplements: \{ icon: Pill/);
    expect(badge).toMatch(/export function SupplementBadge/);
    expect(read("src/components/health/SupplementTracker.jsx")).toMatch(/<SupplementBadge \/>/);
    expect(read("src/components/health/MySupplements.jsx")).toMatch(/<SupplementBadge \/>My supplements/);
    expect(read("src/components/GoalTrackerView.jsx")).toMatch(/g\.area === "supplements" && <SupplementBadge/); // the goal card and the due-today nudge both have area "supplements"
    expect(read("src/components/health/SupplementHistory.jsx")).toMatch(/<HistoryToolbar/); // F-710: the History title badge is the one slate History badge on every tab (the pill still shows in the area switcher)
  });
  it("the Nutrition card has no Add supplement; the Edit link opens the Food page at #supplements, which opens and scrolls to the row", () => {
    expect(read("src/components/health/SupplementTracker.jsx")).not.toMatch(/Add supplement/);
    const food = read("src/pages/Food.jsx");
    expect(food).toMatch(/hash === "#supplements"/);
    expect(food).toMatch(/getElementById\("supplements"\)\?\.scrollIntoView/);
    expect(food).toMatch(/openOnLoad=\{toSupplements\}/);
    expect(read("src/components/health/FoodFocus.jsx")).toMatch(/<li id=\{id\}/);
    expect(read("src/components/health/MySupplements.jsx")).toMatch(/id="supplements"/);
  });
  it("the Food page keeps the add, edit and delete controls", () => {
    const mine = read("src/components/health/MySupplements.jsx");
    expect(mine).toMatch(/Add supplement/);
    expect(mine).toMatch(/onEdit=\{\(supp\) => setForm\(\{ supp \}\)\}/);
    expect(mine).toMatch(/onRemove=\{remove\}/);
  });
});
