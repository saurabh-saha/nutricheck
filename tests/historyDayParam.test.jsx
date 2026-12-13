// F-711: the History link on the Nutrition, Body, Hydration, Mind (and Supplements) pages carries the chosen day; History opens on that one day.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: (_a, cb) => { cb(null); return () => {}; } }));
vi.mock("react-firebase-hooks/auth", () => ({ useAuthState: () => [null, false] }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../src/components/GuestBanner", () => ({ default: () => null }));
vi.mock("../src/utils/favorites", () => ({ getFavorites: async () => [], addFavorite: vi.fn(), removeFavorite: vi.fn(), favoriteKey: (d) => String(d) }));
vi.mock("../src/utils/nutritionTracker", async (orig) => ({ ...(await orig()), getAllEntries: async () => [
  { id: "f1", date: "2026-12-08", meal: "lunch", dish: "1 bowl of dal", nutrition: { calories: 200 } },
  { id: "f2", date: "2026-12-10", meal: "lunch", dish: "2 roti", nutrition: { calories: 300 } }] }));
vi.mock("../src/utils/exerciseTracker", () => ({ getExerciseEntries: async () => [
  { id: "e1", date: "2026-12-08", exerciseId: "pushup", name: "Push-ups", category: "chest", kind: "reps", amount: { sets: [{ reps: 10, kg: 0 }] }, calories: 10, createdAt: 1 },
  { id: "e2", date: "2026-12-10", exerciseId: "squat", name: "Squats", category: "legs", kind: "reps", amount: { sets: [{ reps: 10, kg: 0 }] }, calories: 10, createdAt: 2 }], updateExercise: vi.fn(), deleteExercise: vi.fn() }));
vi.mock("../src/utils/customExercise", () => ({ loadCustomExercises: () => {} }));
vi.mock("../src/utils/water", () => ({ getWaterDays: async () => ({ "2026-12-08": { ml: 500, logs: [{ id: "a", ml: 500, at: 1 }] }, "2026-12-10": { ml: 250, logs: [{ id: "b", ml: 250, at: 1 }] } }), saveWaterDay: async () => {} }));
vi.mock("../src/utils/profile", () => ({ loadProfile: async () => ({}) }));
vi.mock("../src/utils/meditation", () => ({ getMeditationDays: async () => ({ "2026-12-08": { minutes: 10, logs: [{ id: "a", minutes: 10, at: 1 }] }, "2026-12-10": { minutes: 25, logs: [{ id: "b", minutes: 25, at: 1 }] } }), getMeditationGoal: async () => 10, saveMeditationDay: async () => {} }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: History } = await import("../src/pages/History.jsx");
const { historyPath, validHistoryDay } = await import("../src/routes.js");

let root, host, loc;
const Spy = () => { loc = useLocation(); return null; };
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-13T10:00:00")); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });
const open = async (url) => {
  await act(async () => { root.render(<MemoryRouter initialEntries={[url]}><History /><Spy /></MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
};
const days = () => host.querySelectorAll('[data-testid="history-day"]');
const pill = () => host.querySelector('[data-testid="history-header"] input[type="date"]').parentElement.textContent;
const type = async (input, v) => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, v); input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); }); };

describe("History opens on the chosen day", () => {
  it.each([["nutrition", historyPath("nutrition", "2026-12-08"), /dal/, /roti/], ["body", historyPath("body", "2026-12-08"), /Push-ups/, /Squats/],
    ["hydration", historyPath("hydration", "2026-12-08"), /500 ml/, /250 ml/], ["mind", historyPath("mind", "2026-12-08"), /10 min/, /25 min/]])("%s: only that day, with the pill on it", async (_n, url, yes, no) => {
    await open(url);
    expect(days()).toHaveLength(1);
    expect(days()[0].textContent).toMatch(yes);
    expect(host.textContent).not.toMatch(no);
    expect(pill()).toMatch(/Tue.*(8 Dec|Dec 8)/);
    expect(host.querySelector('button[aria-label="Show all dates"]')).not.toBeNull();
  });
  it("a day with no entries shows the empty state and Show all dates, which clears the day", async () => {
    await open(historyPath("hydration", "2026-12-09"));
    expect(days()).toHaveLength(0);
    expect(host.textContent).toContain("Nothing logged on this day.");
    await act(async () => { [...host.querySelectorAll("button")].find((b) => b.textContent === "Show all dates").click(); });
    expect(days()).toHaveLength(2);
    expect(loc.search).toBe("?filter=hydration");
  });
  it("an invalid, malformed or future day is ignored (all dates)", async () => {
    for (const bad of ["2026-12-14", "2027-01-01", "2026-02-30", "yesterday", "2026-1-5", ""]) {
      act(() => root.unmount()); root = createRoot(host);
      await open(`/history?filter=mind&day=${bad}`);
      expect(days(), bad).toHaveLength(2);
      expect(pill(), bad).toMatch(/All dates/);
    }
  });
  it("changing the pill rewrites the URL in place and clearing removes it", async () => {
    await open("/history?filter=mind");
    expect(pill()).toMatch(/All dates/);
    await type(host.querySelector('[data-testid="history-header"] input[type="date"]'), "2026-12-10");
    expect(loc.search).toBe("?filter=mind&day=2026-12-10");
    expect(days()).toHaveLength(1);
    await act(async () => { host.querySelector('button[aria-label="Show all dates"]').click(); });
    expect(loc.search).toBe("?filter=mind");
    expect(days()).toHaveLength(2);
  });
  it("switching area keeps the day", async () => {
    await open(historyPath("body", "2026-12-08"));
    await act(async () => { host.querySelector('[aria-haspopup="listbox"]').click(); });
    await act(async () => { [...host.querySelectorAll('[role="option"] button')].find((o) => /Mind/.test(o.textContent)).click(); });
    expect(loc.search).toBe("?filter=mind&day=2026-12-08");
  });
});

describe("historyPath and validHistoryDay", () => {
  it("adds a valid day, uses the local day string, ignores junk", () => {
    expect(historyPath("nutrition", "2026-12-08")).toBe("/history?day=2026-12-08");
    expect(historyPath("body", "2026-12-08")).toBe("/history?filter=body&day=2026-12-08");
    expect(historyPath("body")).toBe("/history?filter=body");
    expect(historyPath("body", "nope")).toBe("/history?filter=body");
    expect(validHistoryDay("2026-12-13", "2026-12-13")).toBe("2026-12-13");
    expect(validHistoryDay("2026-12-14", "2026-12-13")).toBeNull();
    expect(validHistoryDay("2026-02-30", "2026-12-13")).toBeNull();
  });
});

describe("every page with a History link and a day chip passes its chosen day", () => {
  const read = (f) => readFileSync(join(globalThis.process.cwd(), f), "utf8");
  it.each([["src/pages/NutritionTracker.jsx", 'historyPath("nutrition", selectedDate)'], ["src/pages/Workout.jsx", 'historyPath("body", date)'], ["src/pages/Water.jsx", 'historyPath("hydration", date)'],
    ["src/pages/Meditate.jsx", 'historyPath("mind", date)'], ["src/components/health/SupplementTracker.jsx", 'historyPath("supplements", date)']])("%s", (f, call) => {
    expect(read(f)).toContain(call);
  });
});

describe("F-712: area, day and search survive a reload (the URL is the state)", () => {
  const search = () => host.querySelector('input[type="search"]');
  it("mounting on /history?filter=body&day=...&q=... restores all three", async () => {
    await open("/history?filter=body&day=2026-12-08&q=push");
    expect(host.querySelector('[aria-haspopup="listbox"]').textContent).toMatch(/Body/);
    expect(pill()).toMatch(/Tue.*(8 Dec|Dec 8)/);
    expect(search().value).toBe("push");
    expect(days()).toHaveLength(1);
    expect(host.textContent).toMatch(/Push-ups/);
  });
  it.each([["nutrition", "/history?q=dal", "dal"], ["body", "/history?filter=body&q=squat", "squat"], ["hydration", "/history?filter=hydration&q=250", "250"], ["mind", "/history?filter=mind&q=25", "25"]])("%s: the search text comes back from ?q=", async (_n, url, text) => {
    await open(url);
    expect(search().value).toBe(text);
    expect(days()).toHaveLength(1);
  });
  it("typing writes ?q= in place; clearing removes it; the day pill's clear removes ?day=", async () => {
    await open("/history?filter=mind&day=2026-12-08");
    await type(search(), "10");
    expect(loc.search).toBe("?filter=mind&day=2026-12-08&q=10");
    await type(search(), "");
    expect(loc.search).toBe("?filter=mind&day=2026-12-08");
    await act(async () => { host.querySelector('button[aria-label="Show all dates"]').click(); });
    expect(loc.search).toBe("?filter=mind");
  });
  it("bad values are ignored: unknown area, bad day; a very long q is cut", async () => {
    await open("/history?filter=nonsense&day=zzz");
    expect(host.querySelector('[aria-haspopup="listbox"]').textContent).toMatch(/Nutrition/);
    expect(pill()).toMatch(/All dates/);
    act(() => root.unmount()); root = createRoot(host);
    await open(`/history?filter=mind&q=${"x".repeat(200)}`);
    expect(search().value).toHaveLength(80);
  });
});
