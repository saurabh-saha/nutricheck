import { describe, it, expect } from "vitest";
import { exportData, eraseData, deviceSnapshot, loginIsRecent, exportFileName, COLLECTIONS, SERVER_COLLECTIONS, RECENT_LOGIN_MS } from "../src/utils/accountData.js";

const fakeStorage = (init) => { const m = { ...init }; return Object.assign(m, { getItem: (k) => (k in m && typeof m[k] === "string" ? m[k] : null), setItem: (k, v) => { m[k] = v; }, removeItem: (k) => { delete m[k]; } }); };
// Object.keys on this fake would list the helper functions: hide them
const storageOf = (init) => { const s = fakeStorage(init); for (const f of ["getItem", "setItem", "removeItem"]) Object.defineProperty(s, f, { enumerable: false }); return s; };

const fakeFs = (docs, { deny = [] } = {}) => {
  const store = new Map(Object.entries(docs));
  const refuse = (p) => { if (deny.includes(p[2])) throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }); };
  const key = (p) => p.join("/");
  return {
    store,
    get: async (p) => store.get(key(p)) ?? null,
    list: async (p) => (refuse(p), [...store.keys()]).filter((k) => k.startsWith(`${key(p)}/`) && k.split("/").length === p.length + 1).map((k) => ({ id: k.split("/").pop(), data: store.get(k) })),
    remove: async (p) => { refuse(p); store.delete(key(p)); },
  };
};
const docs = () => ({
  "users/u1": { profile: { age: 30 }, favorites: { a: 1 } },
  "users/u1/water/2026-12-13": { ml: 500, logs: [] },
  "users/u1/weight/2026-12-13": { date: "2026-12-13", kg: 69.5, createdAt: 1 },
  "users/u1/goalScores/2026-12-13": { date: "2026-12-13", score: 6, total: 9, perGoal: {}, updatedAt: 1 },
  "users/u1/meditation/2026-12-13": { minutes: 10, logs: [] },
  "users/u1/intakeHistory/f1": { dish: "roti" },
  "users/u1/exercises/e1": { name: "Squat" },
  "users/u1/healthMeta/consent": { version: 1 },
  // Like real data: the app writes healthPeople/me/reports/{id} and never a healthPeople/me document.
  "users/u1/healthPeople/me/reports/r1": { date: "2026-12-01", markers: [] },
  "users/u1/healthPeople/me/reports/r2": { date: "2026-12-05", markers: [] },
  "users/u1/healthSupplements/s1": { name: "Vitamin D", taken: {} },
  "users/u1/reminderLog/2026-12-13-evening": { at: 1 },
  "users/u1/supplementReminderLog/2026-12-13": { at: 1 },
  "users/u2/water/2026-12-13": { ml: 999, logs: [] }, // someone else
});

describe("F-427: download my data", () => {
  it("a guest gets the device copy only, without the keep-list keys", async () => {
    const s = storageOf({ "nutricheck-water": '{"d":{"ml":250}}', userProfile: '{"age":30}', "nutricheck-theme": "dark" });
    const out = await exportData({ fs: fakeFs({}), uid: null, storage: s, now: new Date("2026-12-13T10:00:00Z") });
    expect(out.signedIn).toBe(false);
    expect(out.device["nutricheck-water"]).toEqual({ d: { ml: 250 } });
    expect(out.device.userProfile).toEqual({ age: 30 });
    expect(out.device["nutricheck-theme"]).toBeUndefined();
    expect(out.account).toBeUndefined();
  });
  it("a signed-in person gets every collection, the health reports, and nobody else's data", async () => {
    const out = await exportData({ fs: fakeFs(docs()), uid: "u1", storage: storageOf({}) });
    expect(out.account.profile.favorites).toEqual({ a: 1 });
    expect(out.account.water).toEqual([{ id: "2026-12-13", data: { ml: 500, logs: [] } }]);
    expect(out.account.intakeHistory[0].data.dish).toBe("roti");
    expect(out.account.healthPeople.map((p) => p.id)).toEqual(["me"]);
    expect(out.account.healthPeople[0].data).toBeNull();
    expect(out.account.healthPeople[0].reports.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(JSON.stringify(out)).not.toContain("999");
    for (const c of COLLECTIONS) expect(out.account).toHaveProperty(c);
  });
  it("names the file by day", () => { expect(exportFileName(new Date("2026-12-13T10:00:00Z"))).toBe("nutricheck-data-2026-12-13.json"); });
});

describe("F-427: delete my account and data", () => {
  it("removes every document of the account (the user document last) and the device copy, and nothing of anyone else", async () => {
    const f = fakeFs(docs());
    const order = [];
    const remove = f.remove; f.remove = async (p) => { order.push(p.join("/")); return remove(p); };
    const s = storageOf({ "nutricheck-water": "{}", userProfile: "{}", "nutricheck-theme": "dark" });
    const { removed } = await eraseData({ fs: f, uid: "u1", storage: s });
    expect(removed).toBe(13); // user doc + 6 logs (food, exercise, water, weight, goal score, meditation) + consent + 2 reports + supplement + 2 server logs; no healthPeople/me document exists
    expect([...f.store.keys()]).toEqual(["users/u2/water/2026-12-13"]);
    expect(order[order.length - 1]).toBe("users/u1");
    expect(Object.keys(s)).toEqual(["nutricheck-theme"]);
  });
  it("a guest only loses the device copy", async () => {
    const f = fakeFs(docs());
    const s = storageOf({ "nutricheck-guest-entries": "[]" });
    expect((await eraseData({ fs: f, uid: null, storage: s })).removed).toBe(0);
    expect(f.store.size).toBeGreaterThan(10);
    expect(Object.keys(s)).toEqual([]);
  });
  it("is safe to run twice", async () => {
    const f = fakeFs(docs()); const s = storageOf({});
    await eraseData({ fs: f, uid: "u1", storage: s });
    expect((await eraseData({ fs: f, uid: "u1", storage: s })).removed).toBe(1); // only the (already absent) user document is retried
  });
  it("a login older than 5 minutes is not recent", () => {
    const now = Date.parse("2026-12-13T10:00:00Z");
    expect(loginIsRecent("2026-12-13T09:58:00Z", now)).toBe(true);
    expect(loginIsRecent(new Date(now - RECENT_LOGIN_MS - 1000).toUTCString(), now)).toBe(false);
    expect(loginIsRecent(undefined, now)).toBe(false);
  });
  it("deviceSnapshot reads JSON and keeps plain text", () => {
    expect(deviceSnapshot(storageOf({ a: "x", b: "[1]" }))).toEqual({ a: "x", b: [1] });
  });
});

// F-600: one test per Firestore path the app or the server writes under users/{uid}.
describe("F-600: every path is exported and erased", () => {
  const PATHS = [
    ["users/u1", (a) => a.profile, "profile, goals, favourites, reminder choice"],
    ["users/u1/intakeHistory/f1", (a) => a.intakeHistory.map((d) => d.id), "foods"],
    ["users/u1/exercises/e1", (a) => a.exercises.map((d) => d.id), "exercises"],
    ["users/u1/water/2026-12-13", (a) => a.water.map((d) => d.id), "water"],
    ["users/u1/weight/2026-12-13", (a) => a.weight.map((d) => d.id), "weight check-ins (F-726)"],
    ["users/u1/goalScores/2026-12-13", (a) => a.goalScores.map((d) => d.id), "daily goal score history (F-740)"],
    ["users/u1/meditation/2026-12-13", (a) => a.meditation.map((d) => d.id), "meditation"],
    ["users/u1/healthSupplements/s1", (a) => a.healthSupplements.map((d) => d.id), "supplements"],
    ["users/u1/healthMeta/consent", (a) => a.healthMeta.map((d) => d.id), "health consent"],
    ["users/u1/healthPeople/me/reports/r1", (a) => a.healthPeople.flatMap((p) => p.reports.map((r) => r.id)), "lab report whose parent healthPeople/me has no document"],
    ["users/u1/healthPeople/me/reports/r2", (a) => a.healthPeople.flatMap((p) => p.reports.map((r) => r.id)), "second lab report"],
    ["users/u1/reminderLog/2026-12-13-evening", (a) => a.reminderLog.map((d) => d.id), "reminder log (server)"],
    ["users/u1/supplementReminderLog/2026-12-13", (a) => a.supplementReminderLog.map((d) => d.id), "supplement reminder log (server)"],
  ];
  it.each(PATHS)("%s (%s) is in the export", async (path, pick) => {
    const out = await exportData({ fs: fakeFs(docs()), uid: "u1", storage: storageOf({}) });
    const id = path.split("/").pop();
    const got = pick(out.account);
    if (id === "u1") expect(got).toEqual(docs()["users/u1"]);
    else expect(got).toContain(id);
  });
  it.each(PATHS)("%s (%s) is erased", async (path) => {
    const f = fakeFs(docs());
    await eraseData({ fs: f, uid: "u1", storage: storageOf({}) });
    expect(f.store.has(path)).toBe(false);
  });
  it("the fake behaves like Firestore: no document for healthPeople/me, so the listing is empty", async () => {
    expect(await fakeFs(docs()).list(["users", "u1", "healthPeople"])).toEqual([]);
  });
  it("another person document under healthPeople is exported and erased with its reports", async () => {
    const f = fakeFs({ ...docs(), "users/u1/healthPeople/p2": { name: "x" }, "users/u1/healthPeople/p2/reports/r9": { date: "2026-12-02", markers: [] } });
    const out = await exportData({ fs: f, uid: "u1", storage: storageOf({}) });
    expect(out.account.healthPeople.map((p) => p.id)).toEqual(["me", "p2"]);
    expect(out.account.healthPeople[1].reports[0].id).toBe("r9");
    await eraseData({ fs: f, uid: "u1", storage: storageOf({}) });
    expect([...f.store.keys()].filter((k) => k.startsWith("users/u1"))).toEqual([]);
  });
  it("collections the browser may not touch (server logs) never stop the export or the erase", async () => {
    const f = fakeFs(docs(), { deny: SERVER_COLLECTIONS });
    const out = await exportData({ fs: f, uid: "u1", storage: storageOf({}) });
    expect(out.account.reminderLog).toEqual([]);
    expect(out.account.healthPeople[0].reports).toHaveLength(2);
    await eraseData({ fs: f, uid: "u1", storage: storageOf({}) });
    expect(f.store.has("users/u1")).toBe(false);
    expect(f.store.has("users/u1/healthPeople/me/reports/r1")).toBe(false);
  });
});
