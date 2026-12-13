/* global process */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MemoryRouter } from "react-router-dom";
import AreaMeta from "../src/components/AreaMeta.jsx";
import { streakInfo } from "../src/utils/streakInfo.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = "2026-12-13";
let host, root;
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-13T10:00:00")); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

const show = (props) => act(() => root.render(<MemoryRouter><AreaMeta historyTo="/h" goalTo="/g" {...props} /></MemoryRouter>));
const chip = () => document.querySelector('[data-testid="area-meta"] button');
const open = () => act(() => chip().click());
const sheet = () => document.querySelector('[role="dialog"]');
const text = () => sheet()?.textContent || "";
const base = (o) => ({ name: "Nutrition", dates: [], date: TODAY, what: "Log at least one food each day to keep the streak.", start: "Log a food today to start a streak.", done: "logged", addLabel: "Add food", onAdd: vi.fn(), onToday: vi.fn(), ...o });

describe("streakInfo", () => {
  it("counts back from today, or yesterday while today is open; a missed day resets; keeps the longest", () => {
    expect(streakInfo(["2026-12-12", "2026-12-11"], TODAY)).toMatchObject({ current: 2, todayKept: false, atRisk: true, longest: 2, last: "2026-12-12" });
    expect(streakInfo(["2026-12-13", "2026-12-12", "2026-12-08", "2026-12-07", "2026-12-06"], TODAY)).toMatchObject({ current: 2, longest: 3, atRisk: false });
    expect(streakInfo(["2026-12-10"], TODAY)).toMatchObject({ current: 0, atRisk: false });
    expect(streakInfo([], TODAY)).toMatchObject({ current: 0, longest: 0, last: null });
  });
});

describe("F-718 the streak chip opens one shared sheet", () => {
  it("shows the title, what counts, the missed-day rule, the stat card, the goal link and the add button", () => {
    show({ streak: 2, sheet: base({ dates: ["2026-12-12", "2026-12-11"] }) });
    open();
    expect(sheet().getAttribute("aria-label")).toBe("Nutrition streak");
    expect(text()).toContain("2 days in a row");
    expect(text()).toContain("Log at least one food each day to keep the streak.");
    expect(text()).toMatch(/whole day missed starts it again/);
    expect(text()).toMatch(/Today: not yet/);
    expect(text()).toMatch(/Longest streak: 2 days/);
    expect(text()).toMatch(/Last logged: /);
    expect(text()).toContain("Change goal in Goals");
    expect(sheet().querySelector('a[href="/g"]')).toBeTruthy();
    expect([...sheet().querySelectorAll("button")].some((b) => b.textContent.includes("Add food"))).toBe(true);
    expect(sheet().textContent).toContain("Close"); // the X
  });
  it.each([
    ["Body", "Add exercise", "Log at least one exercise set each day to keep the streak."],
    ["Hydration", "Add water", "Reach your daily goal of 2.5 L to keep the streak."],
    ["Mind", "Add meditation", "Meditate at least 10 min each day (your goal) to keep the streak."],
  ])("%s: its own words and add button; the button runs the area's add flow once", (name, addLabel, what) => {
    const onAdd = vi.fn();
    show({ streak: 1, sheet: base({ name, what, addLabel, onAdd, dates: [TODAY] }) });
    open();
    expect(text()).toContain(what);
    expect(text()).toContain("Today: kept");
    act(() => [...sheet().querySelectorAll("button")].find((b) => b.textContent.includes(addLabel)).click());
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(sheet()).toBeNull(); // closes first
  });
  it("zero streak: No streak yet, with a one-line how to start", () => {
    show({ streak: 0, sheet: base() });
    open();
    expect(text()).toContain("No streak yet");
    expect(text()).toContain("Log a food today to start a streak.");
    expect(text()).toMatch(/Last logged: never/);
  });
  it("a streak at risk on another day adds for today; on the chosen day otherwise", () => {
    const a = base({ dates: ["2026-12-12"], date: "2026-12-10" });
    show({ streak: 1, sheet: a }); open();
    act(() => [...sheet().querySelectorAll("button")].find((b) => b.textContent.includes("Add food")).click());
    expect(a.onToday).toHaveBeenCalledTimes(1);
    const b = base({ dates: [TODAY], date: "2026-12-10" });
    show({ streak: 1, sheet: b }); open();
    act(() => [...sheet().querySelectorAll("button")].find((x) => x.textContent.includes("Add food")).click());
    expect(b.onToday).not.toHaveBeenCalled();
  });
  it("Esc closes it", () => {
    show({ streak: 1, sheet: base({ dates: [TODAY] }) }); open();
    act(() => { document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); sheet()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(sheet()).toBeNull();
  });
  it("the chip is a 44 px button with the count in its label", () => {
    show({ streak: 3, sheet: base({ dates: [TODAY] }) });
    expect(chip().getAttribute("aria-label")).toBe("3 days in a row. Tap for details.");
    expect(chip().className).toContain("min-h-11");
  });
});

describe("F-718 every area page with a streak chip feeds the sheet", () => {
  it.each([["NutritionTracker", "Add food"], ["Workout", "Add exercise"], ["Water", "Add water"], ["Meditate", "Add meditation"]])("%s", async (page, label) => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(`${process.cwd()}/src/pages/${page}.jsx`, "utf8");
    expect(src).toMatch(/<AreaMeta[^\n]*sheet=\{\{/);
    expect(src).toContain(`addLabel: "${label}"`);
  });
});
