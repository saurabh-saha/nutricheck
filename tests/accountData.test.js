import { describe, it, expect } from "vitest";
import { exportData, eraseData, deviceSnapshot, loginIsRecent, exportFileName, COLLECTIONS, RECENT_LOGIN_MS } from "../src/utils/accountData.js";

const fakeStorage = (init) => { const m = { ...init }; return Object.assign(m, { getItem: (k) => (k in m && typeof m[k] === "string" ? m[k] : null), setItem: (k, v) => { m[k] = v; }, removeItem: (k) => { delete m[k]; } }); };
// Object.keys on this fake would list the helper functions: hide them
const storageOf = (init) => { const s = fakeStorage(init); for (const f of ["getItem", "setItem", "removeItem"]) Object.defineProperty(s, f, { enumerable: false }); return s; };

const fakeFs = (docs) => {
  const store = new Map(Object.entries(docs));
  const key = (p) => p.join("/");
  return {
    store,
    get: async (p) => store.get(key(p)) ?? null,
    list: async (p) => [...store.keys()].filter((k) => k.startsWith(`${key(p)}/`) && k.split("/").length === p.length + 1).map((k) => ({ id: k.split("/").pop(), data: store.get(k) })),
    remove: async (p) => { store.delete(key(p)); },
  };
};
const docs = () => ({
  "users/u1": { profile: { age: 30 }, favorites: { a: 1 } },
  "users/u1/water/2026-12-13": { ml: 500, logs: [] },
  "users/u1/meditation/2026-12-13": { minutes: 10, logs: [] },
  "users/u1/intakeHistory/f1": { dish: "roti" },
  "users/u1/exercises/e1": { name: "Squat" },
  "users/u1/healthMeta/consent": { version: 1 },
  "users/u1/healthPeople/me": { sex: "f" },
  "users/u1/healthPeople/me/reports/r1": { date: "2026-12-01", markers: [] },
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
    expect(out.account.healthPeople[0].reports[0].id).toBe("r1");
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
    expect(removed).toBe(8);
    expect([...f.store.keys()]).toEqual(["users/u2/water/2026-12-13"]);
    expect(order[order.length - 1]).toBe("users/u1");
    expect(order.indexOf("users/u1/healthPeople/me/reports/r1")).toBeLessThan(order.indexOf("users/u1/healthPeople/me"));
    expect(Object.keys(s)).toEqual(["nutricheck-theme"]);
  });
  it("a guest only loses the device copy", async () => {
    const f = fakeFs(docs());
    const s = storageOf({ "nutricheck-guest-entries": "[]" });
    expect((await eraseData({ fs: f, uid: null, storage: s })).removed).toBe(0);
    expect(f.store.size).toBe(9);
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
