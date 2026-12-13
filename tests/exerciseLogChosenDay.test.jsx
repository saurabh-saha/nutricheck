// F-704: the + on a workout row logs on the page's chosen day; the add sheet has no date of its own.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
globalThis.process.env.TZ = "Asia/Kolkata";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const logExercise = vi.fn(async (e) => ({ id: "x1", ...e }));
vi.mock("../src/utils/exerciseTracker", async (orig) => ({ ...(await orig()), logExercise: (...a) => logExercise(...a) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const { default: AddExerciseDialog } = await import("../src/components/AddExerciseDialog.jsx");
const { getTodayDate, formatDate } = await import("../src/utils/nutritionTracker.js");

let root, host;
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); logExercise.mockClear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; vi.useRealTimers(); });

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 10)); });
const btn = (re) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
const open = async (date, props = {}) => {
  await act(async () => { root.render(<AddExerciseDialog open onOpenChange={() => {}} date={date} prefill={{ exerciseId: "bench", sets: [{ reps: 10, kg: 40 }] }} entries={[]} {...props} />); });
  await tick();
};

describe("F-704: logging on the chosen day", () => {
  it("has no date input or picker, and says which day it is logging for", async () => {
    vi.setSystemTime(new Date("2026-12-13T10:00:00Z"));
    await open("2026-12-12");
    expect(document.querySelector('input[type="date"]')).toBeNull();
    expect(document.querySelector('[aria-label="Date"]')).toBeNull();
    expect(document.querySelector('[data-testid="logging-for"]').textContent).toBe("Logging for yesterday");
  });
  it("logging for yesterday saves date = yesterday (not today)", async () => {
    vi.setSystemTime(new Date("2026-12-13T10:00:00Z"));
    await open("2026-12-12");
    await act(async () => { btn(/^Log 1 set/).click(); });
    await tick();
    expect(logExercise).toHaveBeenCalledTimes(1);
    expect(logExercise.mock.calls[0][0].date).toBe("2026-12-12");
  });
  it("a past day shows its date; today shows 'today'", async () => {
    vi.setSystemTime(new Date("2026-12-13T10:00:00Z"));
    await open("2026-12-05");
    expect(document.querySelector('[data-testid="logging-for"]').textContent).toMatch(/Logging for .*5/);
    act(() => root.unmount()); root = createRoot(host);
    await open(getTodayDate());
    expect(document.querySelector('[data-testid="logging-for"]').textContent).toBe("Logging for today");
  });
  it("if midnight passes while the sheet is open, it still saves to the day shown", async () => {
    vi.setSystemTime(new Date("2026-12-13T18:00:00Z")); // 23:30 IST on the 13th
    await open(getTodayDate());
    expect(getTodayDate()).toBe("2026-12-13");
    vi.setSystemTime(new Date("2026-12-13T19:00:00Z")); // 00:30 IST on the 14th
    await act(async () => { btn(/^Log 1 set/).click(); });
    await tick();
    expect(logExercise.mock.calls[0][0].date).toBe("2026-12-13");
  });
});

describe("F-704: a future day", () => {
  it("cannot be logged (the page shows 'Planned for ...; you can log it on the day', and the sheet refuses too)", async () => {
    vi.setSystemTime(new Date("2026-12-13T10:00:00Z"));
    await open("2026-12-15");
    const add = btn(/^Log 1 set/);
    expect(add.disabled).toBe(true);
    await act(async () => { add.click(); });
    expect(logExercise).not.toHaveBeenCalled();
  });
});

describe("F-704: the local-day helper (India evening does not land on the wrong day)", () => {
  it("23:30 IST is still the same local day, 00:30 IST is the next (not the UTC date)", () => {
    expect(formatDate(new Date("2026-12-13T18:00:00Z"))).toBe("2026-12-13"); // 23:30 IST; toISOString would also say the 13th
    expect(formatDate(new Date("2026-12-13T19:00:00Z"))).toBe("2026-12-14"); // 00:30 IST; toISOString would say the 13th
    expect(new Date("2026-12-13T19:00:00Z").toISOString().slice(0, 10)).toBe("2026-12-13");
  });
});
