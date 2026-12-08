import { describe, it, expect, beforeEach, vi } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  KEEP_LOCAL_KEYS, GUEST_DATA_KEYS, unsyncedGuestCount, clearStorage, waitForSync, checkBeforeLogout,
  unsyncedMessage, wipeDeviceData, dropFirestoreDatabases,
} from "../src/utils/deviceData.js";

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

const fill = () => {
  const mine = {
    userProfile: "{}", recommendedIntake: "{}", "nutricheck-onboarding-done": "done", "nutricheck-water": "{}", "nutricheck-meditation": "{}",
    "nutricheck-meditation-goal": "15", "nutricheck-custom-exercises": "[]", mealIdeas: "{}", missFixes: "{}", weightNudgeSnoozedAt: "1",
    "nutricheck-vitamins-open": "1", firstFoodTracked: "1", "nutricheck-goal-tracker-seen": "{}",
  };
  for (const [k, v] of Object.entries(mine)) localStorage.setItem(k, v);
  for (const k of KEEP_LOCAL_KEYS) localStorage.setItem(k, "keep");
  sessionStorage.setItem("nutricheck-landing-sent", "?q=x");
  return Object.keys(mine);
};

describe("wipeDeviceData", () => {
  it("clears every personal localStorage key and all of sessionStorage, and keeps only the preferences", async () => {
    const mine = fill();
    const cleared = await wipeDeviceData({ idb: undefined });
    for (const k of mine) expect(localStorage.getItem(k)).toBeNull();
    for (const k of KEEP_LOCAL_KEYS) expect(localStorage.getItem(k)).toBe("keep");
    expect(sessionStorage.length).toBe(0);
    expect(cleared.sort()).toEqual([...mine].sort());
  });
  it("also clears keys it has never heard of (nothing personal is left behind by accident)", async () => {
    localStorage.setItem("some-future-feature", "x");
    await wipeDeviceData({ idb: undefined });
    expect(localStorage.getItem("some-future-feature")).toBeNull();
  });
  it("keeps dark mode", async () => {
    localStorage.setItem("nutricheck-theme", "light");
    await wipeDeviceData({ idb: undefined });
    expect(localStorage.getItem("nutricheck-theme")).toBe("light");
  });
  it("deletes Firestore's offline databases and nothing else in IndexedDB", async () => {
    const deleted = [];
    const idb = {
      databases: async () => [{ name: "firestore/[DEFAULT]/p/main" }, { name: "firebaseLocalStorageDb" }, { name: "other" }],
      deleteDatabase: (n) => { deleted.push(n); const r = {}; setTimeout(() => r.onsuccess?.(), 0); return r; },
    };
    await dropFirestoreDatabases(idb);
    expect(deleted).toEqual(["firestore/[DEFAULT]/p/main"]);
  });
  it("copes with storage that throws (private mode)", () => {
    const bad = { get length() { throw new Error("blocked"); } };
    expect(() => clearStorage(bad)).not.toThrow();
  });
});

describe("unsynced guest data", () => {
  it("counts items still in the guest keys and ignores empty ones", () => {
    expect(unsyncedGuestCount()).toBe(0);
    localStorage.setItem(GUEST_DATA_KEYS[0], JSON.stringify([{ id: "a" }, { id: "b" }]));
    localStorage.setItem(GUEST_DATA_KEYS[1], "[]");
    localStorage.setItem(GUEST_DATA_KEYS[2], JSON.stringify({ x: 1 }));
    expect(unsyncedGuestCount()).toBe(3);
  });
});

describe("waitForSync and checkBeforeLogout", () => {
  it("is ok when writes finish and no guest data is left", async () => {
    expect(await checkBeforeLogout({ waitPending: () => Promise.resolve() })).toEqual({ ok: true, sync: "synced", guestItems: 0 });
  });
  it("warns (does not hang) when writes do not finish in time", async () => {
    vi.useFakeTimers();
    const p = checkBeforeLogout({ waitPending: () => new Promise(() => {}), ms: 50 });
    await vi.advanceTimersByTimeAsync(60);
    const r = await p;
    vi.useRealTimers();
    expect(r.ok).toBe(false);
    expect(r.sync).toBe("timeout");
    expect(unsyncedMessage(r)).toMatch(/could not be confirmed/);
  });
  it("warns when the wait fails", async () => {
    expect(await waitForSync(Promise.reject(new Error("x")))).toBe("error");
  });
  it("warns about guest data that no account has received, with a count", async () => {
    localStorage.setItem(GUEST_DATA_KEYS[0], JSON.stringify([{ id: "a" }]));
    const r = await checkBeforeLogout({ waitPending: () => Promise.resolve() });
    expect(r).toMatchObject({ ok: false, sync: "synced", guestItems: 1 });
    expect(unsyncedMessage(r)).toMatch(/1 item saved on this device/);
  });
  it("signed out with nothing saved: no waiting and no warning", async () => {
    expect((await checkBeforeLogout({ waitPending: null })).ok).toBe(true);
  });
});

describe("never wiped by anything but an explicit logout", () => {
  const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
  it("wipeDeviceData is called only from logout() in firebaseLogin", () => {
    const users = files("src").filter((f) => /wipeDeviceData\(/.test(readFileSync(f, "utf8")) && !f.endsWith("deviceData.js"));
    expect(users).toEqual([join("src", "utils", "firebaseLogin.jsx")]);
    const src = readFileSync(join("src", "utils", "firebaseLogin.jsx"), "utf8");
    expect(src).toMatch(/export async function logout\(\) \{\s*await signOut\(auth\);\s*await wipeDeviceData\(\);/);
  });
  it("logout() is called only from the account menu's logout handler", () => {
    const users = files("src").filter((f) => /\blogout\(\)/.test(readFileSync(f, "utf8")) && !f.endsWith("firebaseLogin.jsx"));
    expect(users).toEqual([join("src", "components", "ProfileMenu.jsx")]);
  });
  it("a reload does not touch storage: nothing in deviceData runs on import", () => {
    fill();
    const before = localStorage.length;
    // importing again (what a reload does) must not clear anything
    return import("../src/utils/deviceData.js?again").then(() => expect(localStorage.length).toBe(before));
  });
});
