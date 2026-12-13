// F-755: finishing onboarding creates a starting workout plan for someone who has none.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), getDoc: vi.fn(), query: vi.fn(), where: vi.fn(), orderBy: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("../src/utils/track", () => ({ track: vi.fn() }));
vi.mock("../src/context/ProfileContext", () => ({ useIntake: () => ({ setRecommendedIntake: vi.fn() }) }));
const saveRemote = vi.fn(async () => {});
vi.mock("../src/utils/firebaseLogin", async (orig) => ({ ...(await orig()), saveProfileToFirestore: (...a) => saveRemote(...a) }));
const boom = { on: false };
vi.mock("../src/utils/defaultPlan.js", async (orig) => { const m = await orig(); return { ...m, defaultPlanFields: (...a) => { if (boom.on) throw new Error("boom"); return m.defaultPlanFields(...a); } }; });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: Onboarding } = await import("../src/components/Onboarding.jsx");
const { defaultPlanFields, planRowText, defaultPlanAnswers, hasPlanOrOptedOut } = await import("../src/utils/defaultPlan.js");
const { currentPlan } = await import("../src/utils/currentPlan.js");
const { checkPlan } = await import("../src/utils/planRules.js");
import onboardingSrc from "../src/components/Onboarding.jsx?raw";
import plannerSrc from "../src/pages/GymPlanner.jsx?raw";
import workoutSrc from "../src/pages/Workout.jsx?raw";
import trackerSrc from "../src/hooks/useGoalTracker.js?raw";

let root, host;
beforeEach(() => { localStorage.clear(); saveRemote.mockClear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const btn = (re) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
async function run({ goal = "Lose weight" } = {}) {
  await act(async () => { root.render(<MemoryRouter><Onboarding onDone={() => {}} /></MemoryRouter>); });
  await act(async () => { btn(new RegExp(goal)).click(); });
  const inputs = [...document.querySelectorAll("input")];
  await act(async () => { setVal(inputs[0], "34"); setVal(inputs[1], "170"); setVal(inputs[2], "70"); });
  await act(async () => { document.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  await act(async () => { btn(/See my plan/).click(); });
  await tick();
  await act(async () => { btn(/Next/).click(); });
}
const saved = () => JSON.parse(localStorage.getItem("userProfile"));

describe("F-755 the default plan", () => {
  it("finishing onboarding saves a beginner 3-day plan exactly like a hand-made one, and the row says so with a Change plan link", async () => {
    await run();
    const p = saved();
    expect(p.workoutsPerWeek).toBe(3); expect(p.gym.level).toBe("new"); expect(p.gym.plan.sessions).toHaveLength(3); expect(p.gym.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(p.defaultPlan).toBe(true); expect(p.defaultPlanPending).toBe(false); expect(p.goal).toBe("lose"); // the onboarding answers are still there
    const row = document.querySelector("[data-testid=plan-row]");
    expect(row.textContent).toBe("Workout plan: 3 sessions a week (Mon, Wed, Fri), beginner. Change plan");
    expect(row.querySelector("a").getAttribute("href")).toBe("/body/goals");
    expect(document.body.textContent).not.toContain("No workout plan yet");
  });
  it("is the planner's own plan: it passes the plan rules, sessions fall on non-adjacent days, light loads", () => {
    const f = defaultPlanFields({ age: 34, sex: "female", weight: 70 });
    expect(checkPlan(f.gym.plan, { perWeek: 3, level: "new", focus: "balanced", perDay: f.gym.perDay })).toEqual([]);
    expect(planRowText(f)).toMatch(/\(Mon, Wed, Fri\)/);
    for (const s of f.gym.plan.sessions) for (const e of s.exercises) expect(e.sets.length).toBeLessThanOrEqual(4);
  });
  it("uses the answers that exist and safe defaults for the rest", () => {
    expect(defaultPlanAnswers({}).perWeek).toBe(3); expect(defaultPlanAnswers({}).level).toBe("new");
    expect(defaultPlanAnswers({ age: 70 }).perDay).toBeLessThan(defaultPlanAnswers({ age: 30 }).perDay);
    for (const goal of ["lose", "gain", "maintain", undefined]) for (const act of [1.2, 1.9, undefined]) {
      const f = defaultPlanFields({ goal, activityLevel: act, age: 40, sex: "male", weight: 80 });
      expect(f.workoutsPerWeek).toBe(3);
    }
    expect(defaultPlanFields({}).gym.plan.sessions).toHaveLength(3); // nothing known at all
  });
  it("never overwrites or duplicates: a plan, a turned-off plan, a deleted starting plan or a repeat all give nothing", () => {
    const own = { gym: { plan: { sessions: [{ name: "Mine", exercises: [] }] } } };
    expect(defaultPlanFields(own)).toBeNull(); expect(defaultPlanFields({ workoutsPerWeek: 0 })).toBeNull();
    expect(defaultPlanFields({ defaultPlanDismissed: true })).toBeNull(); expect(defaultPlanFields({ defaultPlan: true })).toBeNull();
    expect(hasPlanOrOptedOut({})).toBe(false);
    const once = defaultPlanFields({ age: 30 });
    expect(defaultPlanFields({ age: 30, ...once })).toBeNull();
  });
  it("repeating onboarding keeps the existing plan untouched and shows it in the row", async () => {
    const existing = { workoutsPerWeek: 4, gym: { level: "some", focus: "upper", perDay: 6, start: "2026-11-01", plan: { sessions: [{ name: "A", exercises: [{ id: "bench", sets: [{ reps: 8, kg: 40 }] }] }] } } };
    localStorage.setItem("userProfile", JSON.stringify(existing));
    await run();
    const p = saved();
    expect(p.gym).toEqual(existing.gym); expect(p.workoutsPerWeek).toBe(4); expect(p.defaultPlan).toBeUndefined();
    expect(document.querySelector("[data-testid=plan-row]").textContent).toContain("Change plan");
  });
  it("a deleted starting plan is not made again", async () => {
    localStorage.setItem("userProfile", JSON.stringify({ workoutsPerWeek: 0, defaultPlanDismissed: true, gym: { plan: null } }));
    await run();
    const p = saved();
    expect(p.workoutsPerWeek).toBe(0); expect(p.gym.plan).toBeNull();
    expect(document.body.textContent).toContain("No workout plan yet");
    expect(plannerSrc).toMatch(/if \(!workouts\) data\.defaultPlanDismissed = true/);
  });
  it("a failure keeps the old row, does not block onboarding and marks the plan pending for a quiet retry", async () => {
    boom.on = true;
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await run();
    boom.on = false; err.mockRestore();
    expect(document.body.textContent).toContain("Your other targets"); // the last step still shows
    expect(document.body.textContent).toContain("No workout plan yet. Build one when you like.");
    expect(saved().defaultPlanPending).toBe(true);
    // Body retries once, only for a pending profile, and only when there is still no plan
    expect(workoutSrc).toMatch(/profile\?\.defaultPlanPending/); expect(workoutSrc).toContain("defaultPlanFields(profile)");
    expect(defaultPlanFields({ defaultPlanPending: true, age: 30 }).gym.plan.sessions).toHaveLength(3);
    expect(defaultPlanFields({ defaultPlanPending: true, workoutsPerWeek: 0 })).toBeNull();
  });
  it("Body shows it as a starting plan until it is edited; the Training goal sees 3 sessions a week", () => {
    const f = defaultPlanFields({ age: 30, weight: 70, sex: "male" });
    const prof = { weight: 70, sex: "male", ...f };
    expect(currentPlan(prof, [], new Date(f.gym.start + "T12:00:00")).weekLabel).toMatch(/^Starting plan · Week 1 of 4/);
    const edited = { ...prof, gym: { ...prof.gym, plan: { ...prof.gym.plan, edited: true } } };
    expect(currentPlan(edited, [], new Date(f.gym.start + "T12:00:00")).weekLabel).not.toMatch(/Starting plan/);
    expect(prof.workoutsPerWeek).toBe(3);
    expect(trackerSrc).toContain("Number.isInteger(profile?.workoutsPerWeek)");
  });
  it("existing accounts are not backfilled: the only creators are onboarding finish and the Body retry for pending profiles", () => {
    expect(onboardingSrc).toContain("defaultPlanFields"); expect(workoutSrc).toMatch(/if \(!loaded \|\| retried\.current \|\| !profile\?\.defaultPlanPending\) return/);
  });
});
