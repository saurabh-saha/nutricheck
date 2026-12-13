// F-730 (CTO decision after S01 close): one weight check-in a week, enforced in the data layer, with a clear CTA and visible reasons.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("firebase/auth", () => ({ getAuth: () => ({ currentUser: null }), onAuthStateChanged: (_a, cb) => { cb(null); return () => {}; } }));
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), deleteDoc: vi.fn(), getDoc: vi.fn() }));
vi.mock("../src/utils/firebaseConfig", () => ({ auth: { currentUser: null } }));
vi.mock("../src/utils/profile", () => ({ loadProfile: async () => JSON.parse(localStorage.getItem("userProfile") || "null"), saveProfile: async (p) => { localStorage.setItem("userProfile", JSON.stringify(p)); } }));
const { lockInfo, addDays, dayKey, weekdayDate, sinceText, CheckInLockedError } = await import("../src/utils/weightLog.js");
const { saveCheckIn, deleteCheckIn, checkInStatus } = await import("../src/utils/weightStore.js");
const { weightCard } = await import("../src/utils/goalTracker.js");
const { GoalCard } = await import("../src/components/GoalTrackerView.jsx");
const { default: ProfileFields } = await import("../src/components/ProfileFields.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = dayKey(new Date());
const ago = (n) => addDays(TODAY, -n);
const seed = (obj) => localStorage.setItem("nutricheck-weight", JSON.stringify(Object.fromEntries(Object.entries(obj).map(([d, kg]) => [d, { kg, createdAt: 1 }]))));
let host, root;
const flush = async () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
beforeEach(() => { localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

describe("F-730 lock logic", () => {
  const log = { "2026-12-07": { kg: 69.5, createdAt: 1 } }; // a Monday
  it("locked on day 0 to 6, unlocked on day 7, with the next date by local calendar", () => {
    for (let d = 0; d <= 6; d++) expect(lockInfo(log, addDays("2026-12-07", d)).locked).toBe(true);
    expect(lockInfo(log, "2026-12-14").locked).toBe(false);
    expect(lockInfo(log, "2026-12-09")).toMatchObject({ nextDate: "2026-12-14", nextText: "Mon 14 Dec", days: 2 });
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04"); // across a month and a year
    expect(weekdayDate("2026-12-21")).toBe("Mon 21 Dec");
  });
  it("no check-in yet is never locked; due and overdue come from 8 and 15 days", () => {
    expect(lockInfo({}, TODAY)).toMatchObject({ locked: false, last: null });
    expect(lockInfo(log, "2026-12-15")).toMatchObject({ locked: false, due: true, overdue: false });
    expect(lockInfo(log, "2026-12-22")).toMatchObject({ due: true, overdue: true });
    expect(sinceText(9)).toBe("9 days"); expect(sinceText(21)).toBe("3 weeks");
  });
  it("the card: locked disables the CTA with the date; due and overdue enable it with the right words; one nudge, no duplicates", () => {
    const base = { weight: 69.5, goalWeight: 65, startWeight: 72, lastDate: "2026-12-07", log: [{ date: "2026-12-07", kg: 69.5 }] };
    const locked = weightCard({ ...base, updatedDaysAgo: 2, locked: true, nextText: "Mon 14 Dec" });
    expect(locked.cta).toEqual({ label: "Update weight", disabled: true, reason: "Next check-in on Mon 14 Dec", fixDate: "2026-12-07" });
    expect(locked).toMatchObject({ nudge: "Keep it up", reason: "", action: null });
    expect(weightCard({ ...base, updatedDaysAgo: 10 })).toMatchObject({ state: "almost", reason: "Weekly check-in is due: 10 days since your last weigh-in", nudge: "", cta: { disabled: false, label: "Update weight" } });
    expect(weightCard({ ...base, updatedDaysAgo: 21 })).toMatchObject({ state: "slipping", reason: "Check-in overdue: 3 weeks since your last weigh-in", cta: { label: "Update weight, check-in overdue" } });
    expect(weightCard({ ...base, updatedDaysAgo: 7 })).toMatchObject({ state: "onTrack", nudge: "Time for your weekly check-in" });
  });
});

describe("F-730 the data layer enforces the lock", () => {
  it("rejects a NEW check-in inside the 7 days with a clear error, allows it on day 7", async () => {
    seed({ [ago(3)]: 69.5 });
    await expect(saveCheckIn(TODAY, 69)).rejects.toBeInstanceOf(CheckInLockedError);
    await expect(saveCheckIn(TODAY, 69)).rejects.toThrow(/can be updated again on .*fix a mistake/);
    expect(Object.keys(JSON.parse(localStorage.getItem("nutricheck-weight")))).toEqual([ago(3)]);
    seed({ [ago(7)]: 69.5 });
    await expect(saveCheckIn(TODAY, 69)).resolves.toBeTruthy();
  });
  it("editing an existing entry is always allowed (the last one, or today's), and so is deleting", async () => {
    seed({ [ago(10)]: 71, [ago(2)]: 69.5 });
    await saveCheckIn(ago(2), 69.2); // fix last check-in
    await saveCheckIn(ago(10), 70.8); // an older one
    expect(JSON.parse(localStorage.getItem("nutricheck-weight"))[ago(2)].kg).toBe(69.2);
    await deleteCheckIn(ago(2));
    expect((await checkInStatus(TODAY)).locked).toBe(false); // the previous one is 10 days old: unlocked again
  });
  it("a profile weight with no log counts as the last check-in (backfill); a first weigh-in is never locked", async () => {
    localStorage.setItem("userProfile", JSON.stringify({ weight: 70, weightUpdatedAt: new Date(`${ago(2)}T10:00:00`).toISOString() }));
    const st = await checkInStatus(TODAY);
    expect(st).toMatchObject({ locked: true, allowed: false });
    await expect(saveCheckIn(TODAY, 69)).rejects.toBeInstanceOf(CheckInLockedError);
    localStorage.clear();
    await expect(saveCheckIn(TODAY, 69)).resolves.toBeTruthy(); // no check-in at all: first one
  });
});

const mountCard = async (card) => { await act(async () => { root.render(<MemoryRouter><GoalCard list goal={{ ...card, sentence: "s", visual: { type: "bar", from: "", to: "65 kg", now: "69.5 kg", pos: 0.3 } }} index={0} total={1} onUnsnooze={() => {}} /></MemoryRouter>); }); };
const base = { weight: 69.5, goalWeight: 65, startWeight: 72, lastDate: ago(2), log: [{ date: ago(2), kg: 69.5 }] };
const setVal = async (el, v) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); });

describe("F-730 the Goals weight card", () => {
  it("locked: a disabled Update weight button with the reason next to it and a Fix last check-in link; it never truncates", async () => {
    seed({ [ago(2)]: 69.5 });
    await mountCard(weightCard({ ...base, updatedDaysAgo: 2, locked: true, nextText: "Mon 21 Dec" }));
    const btn = host.querySelector('[data-testid="weight-cta"] button');
    expect(btn.disabled).toBe(true); expect(btn.textContent).toContain("Update weight");
    expect(btn.className).toMatch(/min-h-11/); expect(btn.className).toMatch(/w-full/); expect(btn.querySelector("span").className).not.toMatch(/truncate/);
    expect(host.querySelector('[data-testid="weight-lock-reason"]').textContent).toContain("Next check-in on Mon 21 Dec");
    expect(btn.getAttribute("aria-describedby")).toBe(host.querySelector('[data-testid="weight-lock-reason"]').id);
    expect([...host.querySelectorAll("button")].some((b) => b.textContent === "Fix last check-in")).toBe(true);
    expect(host.querySelectorAll('[data-testid="goal-reason"]')).toHaveLength(1); // one status line: "Keep it up"
    expect(host.querySelector('[data-testid="goal-reason"]').textContent).toBe("Keep it up");
  });
  it("unlocked: the CTA opens the entry sheet prefilled with the last value and saves a check-in for today", async () => {
    seed({ [ago(9)]: 69.5 });
    await mountCard(weightCard({ ...base, lastDate: ago(9), log: [{ date: ago(9), kg: 69.5 }], updatedDaysAgo: 9 }));
    const btn = host.querySelector('[data-testid="weight-cta"] button');
    expect(btn.disabled).toBe(false);
    await act(async () => { btn.click(); });
    const input = document.querySelector('input[aria-label="Weight in kg"]');
    expect(input.value).toBe("69.5");
    expect(document.body.textContent).toContain("Date: Today");
    await setVal(input, "69");
    await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Save").click(); });
    await flush();
    expect(JSON.parse(localStorage.getItem("nutricheck-weight"))[TODAY].kg).toBe(69);
  });
  it("a jump of more than 3 kg asks 'Is this right?' first; an implausible value is refused with the reason", async () => {
    seed({ [ago(9)]: 69.5 });
    await mountCard(weightCard({ ...base, lastDate: ago(9), log: [{ date: ago(9), kg: 69.5 }], updatedDaysAgo: 9 }));
    await act(async () => { host.querySelector('[data-testid="weight-cta"] button').click(); });
    const input = document.querySelector('input[aria-label="Weight in kg"]');
    await setVal(input, "74");
    await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Save").click(); });
    expect(document.body.textContent).toMatch(/Is this right\? 74 kg is 4.5 kg more/);
    expect(JSON.parse(localStorage.getItem("nutricheck-weight"))[TODAY]).toBeUndefined();
    await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Yes, save").click(); });
    await flush();
    expect(JSON.parse(localStorage.getItem("nutricheck-weight"))[TODAY].kg).toBe(74);
    await act(async () => { host.querySelector('[data-testid="weight-cta"] button').click(); });
  });
  it("Fix last check-in opens that entry in edit mode and saving works inside the lock", async () => {
    seed({ [ago(2)]: 69.5 });
    await mountCard(weightCard({ ...base, updatedDaysAgo: 2, locked: true, nextText: "Mon 21 Dec" }));
    await act(async () => { [...host.querySelectorAll("button")].find((b) => b.textContent === "Fix last check-in").click(); });
    expect(document.body.textContent).toContain("Fix last check-in");
    const input = document.querySelector('input[aria-label="Weight in kg"]');
    await setVal(input, "69.2");
    await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Save").click(); });
    await flush();
    expect(JSON.parse(localStorage.getItem("nutricheck-weight"))[ago(2)].kg).toBe(69.2);
  });
});

describe("F-730 the You card", () => {
  const fields = (lock) => renderToStaticMarkup(<MemoryRouter><ProfileFields saved={{ weight: 69.5, height: 170, age: 34, sex: "female" }} impactOf={() => ({ rows: [] })} onSave={() => {}} weightLock={lock} /></MemoryRouter>);
  it("locked: the Weight box is disabled with the date and a Fix link; height, age and sex stay editable", () => {
    const out = fields({ locked: true, reason: "Next check-in on Mon 21 Dec" });
    expect(out).toMatch(/<input[^>]*disabled=""[^>]*value="69.5"|<input[^>]*value="69.5"[^>]*disabled=""/);
    expect((out.match(/disabled=""/g) || []).length).toBe(1);
    expect(out).toContain("Next check-in on Mon 21 Dec");
    expect(out).toContain("Fix last check-in");
  });
  it("unlocked: nothing is disabled and there is no lock text", () => {
    const out = fields({ locked: false, reason: "" });
    expect(out).not.toContain('disabled=""'); expect(out).not.toContain("Next check-in");
  });
});

describe("F-731 Weight history link on the You card", () => {
  const fields = (lock) => renderToStaticMarkup(<MemoryRouter><ProfileFields saved={{ weight: 69.5, height: 170, age: 34, sex: "female" }} impactOf={() => ({ rows: [] })} onSave={() => {}} weightLock={lock} /></MemoryRouter>);
  it("renders with the right href, label and 44 px height, unlocked", () => {
    const out = fields({ locked: false, reason: "" });
    expect(out).toMatch(/<a[^>]*href="\/history\?filter=weight"[^>]*aria-label="Open weight history"|<a[^>]*aria-label="Open weight history"[^>]*href="\/history\?filter=weight"/);
    expect(out).toContain("Weight history"); expect(out).toMatch(/min-h-11[^"]*"[^>]*>(<svg|[^<]*<svg)/);
    expect(out).not.toContain("day=");
  });
  it("stays available when locked, next to the Next check-in text (once)", () => {
    const out = fields({ locked: true, reason: "Next check-in on Mon 21 Dec" });
    expect(out.match(/Open weight history/g)).toHaveLength(1);
    expect(out.indexOf("Next check-in on Mon 21 Dec")).toBeLessThan(out.indexOf("Open weight history"));
  });
  it("with pending edits the leave guard asks 'Discard changes?'; with none it does not", async () => {
    await act(async () => { root.render(<MemoryRouter><ProfileFields saved={{ weight: 69.5, height: 170, age: 34, sex: "female" }} impactOf={() => ({ rows: [] })} onSave={() => {}} weightLock={null} /></MemoryRouter>); });
    const link = host.querySelector('[data-testid="weight-history-link"]');
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await act(async () => { link.click(); });
    expect(confirm).not.toHaveBeenCalled();
    const h = [...host.querySelectorAll("label")].find((l) => l.textContent.startsWith("Height")).querySelector("input");
    await setVal(h, "174");
    await act(async () => { link.click(); });
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/^Discard changes\?/));
    confirm.mockRestore();
  });
});
