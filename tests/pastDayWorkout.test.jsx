// F-713: a past day on the Body page looks like Today: the plan session that applied that weekday (title, ring, bars against the plan, planned rows with
// counters and +), then "Also logged" for what was not in it. Today and future days are unchanged.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: () => () => {} }));
vi.mock("react-firebase-hooks/auth", () => ({ useAuthState: () => [{ uid: "u" }, false] }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../src/components/GuestBanner", () => ({ default: () => null }));
vi.mock("../src/components/WorkoutInsights", () => ({ WorkoutWeekChart: () => null }));
vi.mock("../src/components/MuscleProgress", () => ({ default: () => null }));
vi.mock("../src/components/AddExerciseDialog", () => ({ default: ({ open, date }) => (open ? <div data-testid="sheet" data-date={date} /> : null) }));
vi.mock("../src/hooks/useHowTo", () => ({ useHowTo: () => ({ has: () => false, open: () => {}, sheet: null }) }));
const state = { profile: null, exercises: [] };
vi.mock("../src/utils/useExerciseDay", () => ({ useExerciseDay: ({ date }) => ({ loaded: true, profile: state.profile, exercises: state.exercises, dayExercises: state.exercises.filter((e) => e.date === date), weightKg: 70, added: () => {} }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: Workout } = await import("../src/pages/Workout.jsx");
const { currentPlan } = await import("../src/utils/currentPlan.js");
const { EXERCISES } = await import("../src/utils/exercises.js");

const PROFILE = { workoutsPerWeek: 3, gym: { level: "some", focus: "balanced", perDay: 6 } };
const MON = "2026-12-07", TUE = "2026-12-08", TODAY = "2026-12-13", FUTURE = "2026-12-15";
const planAt = (d) => currentPlan(PROFILE, [], new Date(`${d}T00:00:00`)).plan;
const entry = (id, date, exId, sets, n = 1) => { const ex = EXERCISES.find((e) => e.id === exId); return { id, date, exerciseId: exId, name: ex.name, category: ex.category, kind: "reps", amount: { sets: Array.from({ length: sets }, () => ({ reps: 10, kg: 20 })) }, calories: 10, createdAt: n }; };

let root, host;
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(`${TODAY}T10:00:00`)); state.profile = PROFILE; state.exercises = []; host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });
const open = async (date) => { await act(async () => { root.render(<MemoryRouter initialEntries={[`/body?day=${date}`]}><Workout /></MemoryRouter>); }); await act(async () => { await new Promise((r) => setTimeout(r, 10)); }); };
const heading = () => host.querySelector("section[aria-label$='plan'] h2")?.textContent;
const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

describe("past day on the Body page", () => {
  it("shows the plan session of that weekday as 'Mon 7 Dec: <name>' with done/planned counters, the ring and bars matching the logged sets", async () => {
    const mon = planAt(MON).sessions[0];
    const first = mon.exercises[0];
    state.exercises = [entry("a", MON, first.id, 2)];
    await open(MON);
    expect(heading()).toBe(`${dayLabel(MON)}: ${mon.name}`);
    expect(host.querySelector(`[aria-label="2 of ${first.sets} sets"]`)).not.toBeNull(); // the row's counter
    const planned = mon.exercises.reduce((t, e) => t + e.sets, 0);
    expect(host.querySelector(`svg[aria-label="2 of ${planned} planned sets done"]`)).not.toBeNull(); // the ring
    expect(host.textContent).toContain("sets done"); // a past ring says what was done, not "sets left"
    expect(host.textContent).not.toMatch(/sets left|Today:|Reschedule|Schedule today/);
    expect(host.textContent).toContain(`${first.part.charAt(0).toUpperCase()}${first.part.slice(1)}`.slice(0, 3)); // a bar for the part
    expect(host.querySelectorAll("section[aria-label$='plan'] button svg.lucide-plus").length).toBe(mon.exercises.length); // + on every row
  });
  it("a plan row's + opens the add sheet on THAT day", async () => {
    const mon = planAt(MON).sessions[0];
    state.exercises = [entry("a", MON, mon.exercises[0].id, 1)];
    await open(MON);
    const rowBtn = [...host.querySelectorAll("section[aria-label$='plan'] button")].find((b) => b.querySelector("svg.lucide-plus"));
    await act(async () => { rowBtn.click(); });
    expect(host.querySelector('[data-testid="sheet"]').getAttribute("data-date")).toBe(MON);
  });
  it("what was logged outside the session is listed under 'Also logged' with + Set", async () => {
    const ids = new Set(planAt(MON).sessions.flatMap((s) => s.exercises.map((e) => e.id)));
    const other = EXERCISES.find((e) => e.kind === "reps" && !ids.has(e.id));
    state.exercises = [entry("a", MON, planAt(MON).sessions[0].exercises[0].id, 1), entry("b", MON, other.id, 3, 2)];
    await open(MON);
    expect(host.textContent).toContain("Also logged");
    const feed = host.querySelector("[aria-label='Logged exercises']");
    expect(feed.textContent).toContain(other.name);
    expect(feed.querySelector(`button[aria-label*="Set"], button[aria-label*="set"]`)).not.toBeNull();
    expect(host.querySelector(`svg[aria-label$="planned sets done"]`).getAttribute("aria-label")).toMatch(/^1 of /); // unplanned sets do not fill the ring
  });
  it("a day the person ran another session than the schedule shows the one with the most overlap", async () => {
    const sessions = planAt(TUE).sessions; // Tuesday is a rest day for three sessions; log session 2's first exercise
    state.exercises = [entry("a", TUE, sessions[2].exercises[0].id, 2)];
    await open(TUE);
    expect(heading()).toBe(`${dayLabel(TUE)}: ${sessions[2].name}`);
  });
  it("a rest day with nothing logged: 'Rest day', no planned list, the empty state", async () => {
    await open(TUE);
    expect(host.textContent).toContain("Rest day");
    expect(host.querySelector("section[aria-label$='plan']")).toBeNull();
    expect(host.textContent).toContain("Nothing logged for this day yet");
  });
  it("a rest day with a logged exercise (not in the plan) lists it in the Today-style rows", async () => {
    const ids = new Set(planAt(TUE).sessions.flatMap((s) => s.exercises.map((e) => e.id)));
    const other = EXERCISES.find((e) => e.kind === "reps" && !ids.has(e.id));
    state.exercises = [entry("b", TUE, other.id, 2)];
    await open(TUE);
    expect(host.textContent).toContain("Rest day");
    expect(host.querySelector("[aria-label='Logged exercises']").textContent).toContain(other.name);
  });
  it("no plan at all: no title, the ring says 'sets done', logged exercises listed; empty day shows the empty state", async () => {
    state.profile = { ...PROFILE, workoutsPerWeek: 0 };
    const ex = EXERCISES.find((e) => e.kind === "reps");
    state.exercises = [entry("a", MON, ex.id, 3)];
    await open(MON);
    expect(host.querySelector("section[aria-label$='plan']")).toBeNull();
    expect(host.querySelector('svg[aria-label="3 sets done"]')).not.toBeNull();
    expect(host.textContent).toContain(ex.name);
    act(() => root.unmount()); root = createRoot(host);
    await open(TUE);
    expect(host.textContent).toContain("Nothing logged for this day yet");
  });
});

describe("today and future days are as before", () => {
  it("today: 'Today: ...' and the live controls", async () => {
    await open(TODAY);
    expect(host.querySelector("section[aria-label=\"Today's plan\"], section[aria-label='Rest day plan']") || host.textContent.includes("Rest day")).toBeTruthy();
    expect(host.textContent).not.toContain("Also logged");
  });
  it("a future day: 'Planned: ...', read only, no add button", async () => {
    await open(FUTURE);
    expect(host.textContent).toMatch(/Planned for /);
    expect(host.textContent).not.toContain("Add exercise");
  });
});
