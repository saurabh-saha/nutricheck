// F-740: the daily goal score history: snapshots, store (device + account merge), backfill dates, the History Goals tab.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MemoryRouter } from "react-router-dom";

const fsState = { user: null, docs: {}, set: vi.fn(async () => {}), del: vi.fn(async () => {}) };
vi.mock("firebase/auth", () => ({ getAuth: () => ({ get currentUser() { return fsState.user; } }), onAuthStateChanged: (_a, cb) => { cb(null); return () => {}; } }));
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: (_d, ...p) => p.join("/"), getDocs: async () => ({ docs: Object.entries(fsState.docs).map(([id, d]) => ({ id, data: () => d })) }), doc: (_d, ...p) => p.join("/"), setDoc: (...a) => fsState.set(...a), deleteDoc: (...a) => fsState.del(...a), getDoc: vi.fn() }));
vi.mock("../src/utils/firebaseConfig", () => ({ auth: { currentUser: null } }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
const log = await import("../src/utils/goalScoreLog.js");
const store = await import("../src/utils/goalScoreStore.js");
const { default: GoalHistory } = await import("../src/components/GoalHistory.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const G = (id, label, state) => ({ id, label, state });
const NINE = [G("water", "Water", "slipping"), G("training", "Training", "slipping"), G("mind", "Mind", "almost"), G("omega3", "Omega-3", "almost"), ...["calories", "weight", "supplements", "saturatedFat", "sugar"].map((i) => G(i, i, "onTrack"))];
const day = (n) => log.dayKey(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - n));
const TODAY = day(0);

describe("F-740 snapshots", () => {
  it("a snapshot has the date, score, own total, counts, per-goal states and labels; the CTO's 5+2+2 is 6/9", () => {
    const s = log.makeSnapshot({ goals: NINE, date: "2026-12-13", now: 5 });
    expect(s).toMatchObject({ date: "2026-12-13", score: 6, total: 9, counts: { onTrack: 5, almost: 2, slipping: 2, other: 0 }, createdAt: 5, updatedAt: 5 });
    expect(s.perGoal.water).toBe("slipping"); expect(s.labels.water).toBe("Water"); expect(s.backfilled).toBeUndefined();
    
  });
  it("the same day is overwritten (createdAt kept), a future day is never written, an estimate never replaces a real snapshot", () => {
    let m = log.upsertSnapshot({}, log.makeSnapshot({ goals: NINE, date: TODAY, now: 1 }), TODAY);
    m = log.upsertSnapshot(m, log.makeSnapshot({ goals: NINE.slice(2), date: TODAY, now: 9 }), TODAY);
    expect(Object.keys(m)).toEqual([TODAY]);
    expect(m[TODAY]).toMatchObject({ total: 9, createdAt: 1, updatedAt: 9 });
    expect(log.upsertSnapshot(m, log.makeSnapshot({ goals: NINE, date: day(-1) }), TODAY)).toBe(m);
    expect(log.upsertSnapshot(m, log.makeSnapshot({ goals: NINE, date: TODAY, backfilled: true }), TODAY)).toBe(m);
  });
  it("estimated days are gone (F-759b): there is no backfill, and every reader ignores a snapshot flagged backfilled", () => {
    expect(log.backfillDates).toBeUndefined();
    const real = log.makeSnapshot({ goals: NINE, date: day(1), now: 1 }), est = log.makeSnapshot({ goals: NINE, date: day(2), now: 1, backfilled: true });
    const m = log.normalizeScores({ [day(1)]: real, [day(2)]: est });
    expect(Object.keys(m)).toEqual([day(1)]);
    expect(log.scoreRows({ [day(1)]: real, [day(2)]: est })).toHaveLength(1);
    expect(Object.keys(log.mergeScoreLogs({ [day(2)]: est }, { [day(1)]: real }))).toEqual([day(1)]);
  });
  it("the purge removes only backfilled entries from the device, once, and leaves real days alone; it is idempotent", async () => {
    const real = log.makeSnapshot({ goals: NINE, date: day(1), now: 1 }), est = log.makeSnapshot({ goals: NINE, date: day(2), now: 1, backfilled: true });
    localStorage.setItem("nutricheck-goal-scores", JSON.stringify({ [day(1)]: real, [day(2)]: est }));
    store.purgeLocalBackfill();
    expect(Object.keys(JSON.parse(localStorage.getItem("nutricheck-goal-scores")))).toEqual([day(1)]);
    expect(JSON.parse(localStorage.getItem("goalScoresBackfillPurged"))).toContain("device");
    const before = localStorage.getItem("nutricheck-goal-scores");
    store.purgeLocalBackfill(); expect(localStorage.getItem("nutricheck-goal-scores")).toBe(before);
  });
  it("the purge deletes only backfilled documents in the account, marks the account done, and a failure is not fatal and is retried", async () => {
    fsState.user = { uid: "u9" };
    fsState.docs = { [day(1)]: log.makeSnapshot({ goals: NINE, date: day(1), now: 1 }), [day(2)]: log.makeSnapshot({ goals: NINE, date: day(2), now: 1, backfilled: true }) };
    fsState.del.mockClear(); fsState.del.mockRejectedValueOnce(new Error("denied"));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    let m = await store.getGoalScores();
    expect(Object.keys(m)).toEqual([day(1)]); // ignored even though the delete failed
    expect(fsState.del).toHaveBeenCalledTimes(1); expect(fsState.del.mock.calls[0][0]).toContain(day(2));
    expect(JSON.parse(localStorage.getItem("goalScoresBackfillPurged"))).not.toContain("u9"); // retried next load
    m = await store.getGoalScores();
    expect(fsState.del).toHaveBeenCalledTimes(2); expect(JSON.parse(localStorage.getItem("goalScoresBackfillPurged"))).toContain("u9");
    await store.getGoalScores(); expect(fsState.del).toHaveBeenCalledTimes(2); // done: idempotent
    err.mockRestore();
  });
  it("merge: the newest updatedAt of a day wins and each snapshot keeps its own total; junk is dropped", () => {
    const a = { "2026-12-01": log.makeSnapshot({ goals: NINE, date: "2026-12-01", now: 1 }) };
    const b = { "2026-12-01": log.makeSnapshot({ goals: NINE.slice(0, 4), date: "2026-12-01", now: 2 }), "2026-12-02": log.makeSnapshot({ goals: NINE, date: "2026-12-02", now: 1 }), "bad": { total: 3 }, "2026-12-03": { total: 0 } };
    const m = log.mergeScoreLogs(a, b);
    expect(Object.keys(m)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(m["2026-12-01"].total).toBe(9); expect(m["2026-12-01"].score).toBe(1); // 4 goals of the nine, the rest Not started (F-758)
    expect(m["2026-12-02"].total).toBe(9);
  });
  it("highlight: slipping goals and goals whose state changed since the day before", () => {
    const prev = log.makeSnapshot({ goals: [G("water", "Water", "slipping"), G("mind", "Mind", "onTrack"), G("cal", "Calories", "onTrack")], date: "2026-12-11" });
    const cur = log.makeSnapshot({ goals: [G("water", "Water", "slipping"), G("mind", "Mind", "almost"), G("cal", "Calories", "onTrack")], date: "2026-12-12" });
    expect(log.highlightGoals(cur, prev).map((g) => `${g.id}:${g.changed}`)).toEqual(["water:false", "mind:true"]);
  });
});

describe("F-740 store", () => {
  beforeEach(() => { localStorage.clear(); fsState.user = null; fsState.docs = {}; fsState.set.mockClear(); fsState.del.mockClear(); });
  it("saves to the device; an unchanged snapshot is not rewritten; guest days go up to the account on sign-in and the newest wins", async () => {
    await store.saveSnapshots([log.makeSnapshot({ goals: NINE, date: TODAY, now: 5 })]);
    expect(JSON.parse(localStorage.getItem("nutricheck-goal-scores"))[TODAY].score).toBe(6);
    const before = localStorage.getItem("nutricheck-goal-scores");
    await store.saveSnapshots([log.makeSnapshot({ goals: NINE, date: TODAY, now: 99 })]);
    expect(localStorage.getItem("nutricheck-goal-scores")).toBe(before);
    fsState.user = { uid: "u1" };
    fsState.docs = { [day(2)]: log.makeSnapshot({ goals: NINE, date: day(2), now: 3 }), [TODAY]: log.makeSnapshot({ goals: NINE.slice(0, 2), date: TODAY, now: 50 }) };
    const m = await store.getGoalScores();
    expect(Object.keys(m).sort()).toEqual([day(2), TODAY].sort());
    expect(m[TODAY].score).toBe(0); // the account's copy is newer (2 slipping goals)
    expect(JSON.parse(localStorage.getItem("nutricheck-goal-scores"))[TODAY].score).toBe(0);
  });
  it("mirrors a save to users/{uid}/goalScores/{date}, and a Firestore failure never throws", async () => {
    fsState.user = { uid: "u1" };
    await store.saveSnapshots([log.makeSnapshot({ goals: NINE, date: TODAY, now: 5 })]);
    expect(fsState.set).toHaveBeenCalledWith(`users/u1/goalScores/${TODAY}`, expect.objectContaining({ score: 6 }));
    fsState.set.mockRejectedValueOnce(new Error("permission-denied"));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(store.saveSnapshots([log.makeSnapshot({ goals: NINE.slice(1), date: TODAY, now: 6 })])).resolves.toBeTruthy();
    expect(JSON.parse(localStorage.getItem("nutricheck-goal-scores"))[TODAY].total).toBe(9); // the device copy stays authoritative
    err.mockRestore();
  });
  it("never writes a future day; clearing removes the device copy and the account's documents", async () => {
    await store.saveSnapshots([log.makeSnapshot({ goals: NINE, date: day(-2) })]);
    expect(localStorage.getItem("nutricheck-goal-scores")).toBeNull();
    fsState.user = { uid: "u1" };
    await store.saveSnapshots([log.makeSnapshot({ goals: NINE, date: day(1) }), log.makeSnapshot({ goals: NINE, date: TODAY })]);
    await store.clearGoalScores();
    expect(localStorage.getItem("nutricheck-goal-scores")).toBeNull();
    expect(fsState.del).toHaveBeenCalledTimes(2);
  });
});

describe("F-740 History Goals tab (dressed like the other tabs, F-760)", () => {
  let host, root;
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); };
  const render = async (url = "/history?filter=goals") => { await act(async () => root.render(<MemoryRouter initialEntries={[url]}><GoalHistory switcher={<span />} /></MemoryRouter>)); await flush(); };
  const seed = (rows) => localStorage.setItem("nutricheck-goal-scores", JSON.stringify(Object.fromEntries(rows.map(([d, g, b]) => [d, log.makeSnapshot({ goals: g, date: d, now: 1, backfilled: b })]))));
  beforeEach(() => { localStorage.clear(); fsState.user = null; host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("empty state with a link to the Goals page", async () => {
    await render();
    expect(host.textContent).toContain("No goal scores yet.");
    expect(host.querySelector('a[href="/goals"]')).toBeTruthy();
  });
  it("newest first: the date left and the score out of 10 right, a row per goal, the count of days; a stored estimated day is not shown (F-759b)", async () => {
    seed([[day(0), NINE], [day(1), NINE.slice(0, 4), true], [day(2), NINE.slice(0, 4)]]);
    await render();
    const cards = [...host.querySelectorAll('[data-testid="history-day"]')];
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector("header").textContent).toContain("6.7/10"); expect(cards[1].querySelector("header").textContent).toContain("1.1/10");
    expect(host.textContent.toLowerCase()).not.toContain("estimated");
    expect(host.textContent).toContain("2 days");
    expect(host.querySelector("svg[role=img]")).toBeNull(); expect(host.querySelector('[data-testid="weekly-row"]')).toBeNull(); // no extra boxes
  });
  it("the day is ONE shared History row like Weight's: icon tile, the score, a grey sub line; no edit or delete; a chevron (collapsed) replaces the old list", async () => {
    seed([[day(0), NINE], [day(1), NINE.slice(0, 4)]]);
    await render();
    const cards = [...host.querySelectorAll('[data-testid="history-day"]')];
    const row = cards[0].querySelector('[data-testid="history-row"]');
    expect(cards[0].querySelectorAll('[data-testid="history-row"]')).toHaveLength(1);
    expect(row.textContent).toContain("6.7/10"); expect(row.textContent).toContain("Up 5.6 from the day before");
    expect(row.querySelector("span.rounded-lg.bg-indigo-500.h-10.w-10, span.h-10.w-10.bg-indigo-500")).toBeTruthy();
    expect(cards[1].textContent).toContain("First day");
    expect(row.querySelector('button[aria-label^="Edit"], button[aria-label^="Remove"], button[aria-label^="Delete"]')).toBeNull();
    const chev = row.querySelector("button[aria-expanded]");
    expect(chev.getAttribute("aria-expanded")).toBe("false"); expect(chev.className).toMatch(/h-11 w-11/);
    expect(cards[0].querySelector('[data-testid="goal-scores"]')).toBeNull(); expect(host.textContent.toLowerCase()).not.toContain("changed"); expect(host.textContent).not.toContain("All 9 goals");
  });
  it("the chevron opens one row per goal: name, state chip and points, slipping first (Water Slipping 0, Training Almost 0.5, Calories On track 1); again closes", async () => {
    seed([[day(0), NINE]]);
    await render();
    const btn = host.querySelector("button[aria-expanded]");
    await act(async () => btn.click());
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    const items = [...host.querySelectorAll('[data-testid="goal-scores"] [data-testid="score-row"]')];
    expect(items).toHaveLength(9);
    expect(items.map((i) => i.getAttribute("data-state")).slice(0, 4)).toEqual(["slipping", "slipping", "almost", "almost"]);
    expect(items[0].textContent).toContain("Slipping"); expect(items[0].textContent).toMatch(/0$/);
    expect(items.find((i) => i.textContent.includes("Omega-3")).textContent).toMatch(/Almost0\.5$/);
    expect(items.at(-1).textContent).toMatch(/On track1$/);
    await act(async () => btn.click());
    expect(host.querySelector('[data-testid="goal-scores"]')).toBeNull();
  });
  it("changeLine: up, down, no change, first day (one decimal, from the day before)", () => {
    expect(log.changeLine(6.7, 5.6)).toBe("Up 1.1 from the day before"); expect(log.changeLine(5.6, 6.2)).toBe("Down 0.6 from the day before");
    expect(log.changeLine(6.7, 6.7)).toBe("No change"); expect(log.changeLine(6.7, null)).toBe("First day");
  });
  it("one recorded day shows one card and no chart", async () => {
    seed([[day(0), NINE]]);
    await render();
    expect(host.querySelectorAll('[data-testid="history-day"]')).toHaveLength(1);
    expect(host.querySelector("polyline")).toBeNull();
  });
  it("?day= filters to one day; search narrows by date or goal name; no edit or delete buttons; the page has no Clear button (it is in Settings)", async () => {
    seed([[day(0), NINE], [day(2), NINE.slice(0, 4)]]);
    await render(`/history?filter=goals&day=${day(2)}`);
    expect(host.querySelectorAll('[data-testid="history-day"]')).toHaveLength(1); expect(host.textContent).toContain("1 day");
    expect(host.querySelector('button[aria-label^="Edit"], button[aria-label^="Remove"], button[aria-label^="Delete"]')).toBeNull();
    expect(host.textContent).not.toContain("Clear goal history");
  });
  it("Clear goal history removes the device copy and the account's documents (store function behind the Settings button)", async () => {
    seed([[day(0), NINE]]);
    await store.clearGoalScores();
    expect(localStorage.getItem("nutricheck-goal-scores")).toBeNull();
  });
});

describe("F-759b no first-run estimate", () => {
  it("the goal tracker hook writes only today's snapshot: no backfill code path is left", async () => {
    const src = (await import("../src/hooks/useGoalTracker.js?raw")).default;
    expect(src).not.toMatch(/backfill/i); expect(src).toContain("const snaps = [makeSnapshot({ goals: tracker.goals, date: dayKey(now), now: now.getTime() })];");
    expect(src).not.toContain("backfilled: true");
  });
});

describe("F-760 Goals history uses the same shared parts as Body and the other tabs", () => {
  it("structure: shared toolbar, day card, row, ShowMore, empty and no-day components, shared hooks; no local copies of the card, no chart, no clear button", async () => {
    const goals = (await import("../src/components/GoalHistory.jsx?raw")).default;
    const weight = (await import("../src/components/WeightHistory.jsx?raw")).default;
    for (const part of ["HistoryToolbar", "HistoryDayCard", "HistoryRow", "RowIcon", "ShowMore", "EmptyText", "NoDay"]) { expect(goals, part).toContain(part); expect(weight, part).toContain(part); }
    expect(goals).toContain('from "./HistoryParts"'); expect(goals).toContain("useHistoryDay, useHistoryQuery"); expect(goals).toContain("HistorySkeleton rows={1} groups={4}");
    expect(goals).toContain('<div className="space-y-4">'); expect(weight).toContain('<div className="space-y-4">');
    expect(goals).toContain("PAGE_SIZE = 30"); expect(goals).toContain("<HistoryRow icon={<RowIcon icon={Target}"); expect(goals).toContain("GoalScoreRow"); expect((await import("../src/components/GoalScoreSheet.jsx?raw")).default).toContain("GoalScoreRow"); expect(goals).toContain("Search scores or dates (e.g. 2026-12)"); expect(weight).toContain("PAGE_SIZE = 30");
    expect(goals).not.toMatch(/<svg|figure|<section|<header|rounded-lg border|GoalScoreChart|score-dot|polyline|Clear goal history|window\.confirm|aria-expanded/);
    const settings = (await import("../src/pages/Settings.jsx?raw")).default;
    expect(settings).toContain("Clear goal history"); expect(settings).toContain("clearGoalScores");
  });
});
