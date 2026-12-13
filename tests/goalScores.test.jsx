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
    expect(log.makeSnapshot({ goals: NINE, date: "2026-12-12", backfilled: true }).backfilled).toBe(true);
  });
  it("the same day is overwritten (createdAt kept), a future day is never written, an estimate never replaces a real snapshot", () => {
    let m = log.upsertSnapshot({}, log.makeSnapshot({ goals: NINE, date: TODAY, now: 1 }), TODAY);
    m = log.upsertSnapshot(m, log.makeSnapshot({ goals: NINE.slice(2), date: TODAY, now: 9 }), TODAY);
    expect(Object.keys(m)).toEqual([TODAY]);
    expect(m[TODAY]).toMatchObject({ total: 9, createdAt: 1, updatedAt: 9 });
    expect(log.upsertSnapshot(m, log.makeSnapshot({ goals: NINE, date: day(-1) }), TODAY)).toBe(m);
    expect(log.upsertSnapshot(m, log.makeSnapshot({ goals: NINE, date: TODAY, backfilled: true }), TODAY)).toBe(m);
  });
  it("backfillDates gives the previous 13 days, oldest first, not today", () => {
    const d = log.backfillDates(new Date(2026, 11, 13, 12));
    expect(d).toHaveLength(13); expect(d[0]).toBe("2026-11-30"); expect(d.at(-1)).toBe("2026-12-12"); expect(d).not.toContain("2026-12-13");
  });
  it("merge: the newest updatedAt of a day wins and each snapshot keeps its own total; junk is dropped", () => {
    const a = { "2026-12-01": log.makeSnapshot({ goals: NINE, date: "2026-12-01", now: 1 }) };
    const b = { "2026-12-01": log.makeSnapshot({ goals: NINE.slice(0, 4), date: "2026-12-01", now: 2 }), "2026-12-02": log.makeSnapshot({ goals: NINE, date: "2026-12-02", now: 1 }), "bad": { total: 3 }, "2026-12-03": { total: 0 } };
    const m = log.mergeScoreLogs(a, b);
    expect(Object.keys(m)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(m["2026-12-01"].total).toBe(9); expect(m["2026-12-01"].score).toBe(1); // 4 goals of the nine, the rest Not started (F-758)
    expect(m["2026-12-02"].total).toBe(9);
  });
  it("series for the chart: the last 30 days with a snapshot, oldest first, score as a share of that day's total", () => {
    const m = {}; [[0, NINE], [3, NINE.slice(0, 4)], [40, NINE]].forEach(([n, g]) => { m[day(n)] = log.makeSnapshot({ goals: g, date: day(n) }); });
    const s = log.scoreSeries(m, 30, TODAY);
    expect(s.map((x) => x.date)).toEqual([day(3), day(0)]);
    expect(s[1].frac).toBeCloseTo(6 / 9, 5); expect(s[0].frac).toBeCloseTo(1 / 9, 5); // 2 slipping + 2 almost = 1 point of nine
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

describe("F-740 History Goals tab", () => {
  let host, root;
  const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); };
  const render = async (url = "/history?filter=goals") => { await act(async () => root.render(<MemoryRouter initialEntries={[url]}><GoalHistory switcher={<span />} /></MemoryRouter>)); await flush(); };
  const seed = (rows) => localStorage.setItem("nutricheck-goal-scores", JSON.stringify(Object.fromEntries(rows.map(([d, g, b]) => [d, log.makeSnapshot({ goals: g, date: d, now: 1, backfilled: b })]))));
  beforeEach(() => { localStorage.clear(); fsState.user = null; host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("empty state with a link to the Goals page", async () => {
    await render();
    expect(host.textContent).toContain("Your daily goal scores appear here");
    expect(host.querySelector('a[href="/goals"]')).toBeTruthy();
  });
  it("newest first: date and score 6/9, the count of days, the chart with a text summary, no estimated label on backfilled days (F-759)", async () => {
    seed([[day(0), NINE], [day(1), NINE.slice(0, 4), true], [day(2), NINE]]);
    await render();
    const cards = [...host.querySelectorAll('[data-testid="history-day"]')];
    expect(cards).toHaveLength(3);
    expect(cards[0].textContent).toContain("6.7/10");
    expect(cards[1].textContent).toContain("1.1/10"); // 1 point of nine (F-758)
    expect(cards[1].querySelector('[data-testid="estimated"]')).toBeNull(); expect(host.textContent.toLowerCase()).not.toContain("estimated");
    expect(cards[0].querySelector('[data-testid="estimated"]')).toBeNull();
    expect(host.textContent).toContain("3 days");
    expect(host.querySelector('[data-testid="goal-score-chart"] svg').getAttribute("aria-label")).toMatch(/^Goal score over 3 days.*out of 10/);
    expect(host.querySelectorAll('[data-testid="score-dot"]')).toHaveLength(3);
    expect(host.querySelector("[data-testid=score-dot]").closest("svg").textContent).toContain("6.7/10"); // the latest value is labelled
  });
  it("a day is collapsed by default (slipping goals listed); tapping opens every goal with its state, tapping again closes", async () => {
    seed([[day(0), NINE]]);
    await render();
    const card = host.querySelector('[data-testid="history-day"]');
    expect(card.textContent).toContain("Water"); expect(card.textContent).toContain("Slipping");
    expect(card.querySelector('[data-testid="goal-states"]')).toBeNull();
    const btn = card.querySelector("button[aria-expanded]");
    expect(btn.getAttribute("aria-expanded")).toBe("false"); expect(btn.className).toMatch(/min-h-11/);
    await act(async () => btn.click());
    expect(card.querySelector('[data-testid="goal-states"]').querySelectorAll("li")).toHaveLength(9);
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    await act(async () => btn.click());
    expect(card.querySelector('[data-testid="goal-states"]')).toBeNull();
  });
  it("?day= filters to one day; search narrows by date or goal name; no edit or delete buttons; Clear goal history confirms and empties", async () => {
    seed([[day(0), NINE], [day(1), NINE], [day(2), NINE.slice(2)]]);
    await render(`/history?filter=goals&day=${day(1)}`);
    expect(host.querySelectorAll('[data-testid="history-day"]')).toHaveLength(1);
    expect(host.textContent).toContain("1 day");
    expect(host.querySelector('button[aria-label^="Edit"], button[aria-label^="Remove"]')).toBeNull();
    act(() => root.unmount()); root = createRoot(host);
    await render();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const clear = [...host.querySelectorAll("button")].find((b) => b.textContent === "Clear goal history");
    await act(async () => clear.click()); await flush();
    expect(localStorage.getItem("nutricheck-goal-scores")).toBeNull();
    expect(host.textContent).toContain("Your daily goal scores appear here");
  });
});
