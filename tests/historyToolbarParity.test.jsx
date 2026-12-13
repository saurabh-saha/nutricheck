// F-710: every History tab renders the same toolbar (title, switcher, count, date-filter pill, search) and the same day card (date left, summary right,
// rows with edit/delete icons); search and the date filter work on each.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: { uid: "u1" } }), onAuthStateChanged: (_a, cb) => { cb(null); return () => {}; } }));
vi.mock("react-firebase-hooks/auth", () => ({ useAuthState: () => [{ uid: "u1" }, false] }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../src/components/GuestBanner", () => ({ default: () => null }));
const AT = new Date("2026-12-12T19:00:00").getTime();
vi.mock("../src/utils/water", () => ({ getWaterDays: async () => ({ "2026-12-12": { ml: 500, logs: [{ id: "a", ml: 500, at: 1 }] }, "2026-12-10": { ml: 250, logs: [{ id: "b", ml: 250, at: 1 }] } }), saveWaterDay: async () => {} }));
vi.mock("../src/utils/profile", () => ({ loadProfile: async () => ({}) }));
vi.mock("../src/utils/meditation", () => ({ getMeditationDays: async () => ({ "2026-12-12": { minutes: 10, logs: [{ id: "a", minutes: 10, at: 1 }] }, "2026-12-10": { minutes: 25, logs: [{ id: "b", minutes: 25, at: 1 }] } }), getMeditationGoal: async () => 10, saveMeditationDay: async () => {} }));
vi.mock("../src/hooks/useHealth", () => ({ useHealth: () => ({ loaded: true, signedIn: true, consented: true, failed: false, reload: async () => {}, reports: [
  { id: "r1", date: "2026-12-12", lab: "Alpha Labs", markers: [{ flag: "low" }], createdAt: 1 }, { id: "r2", date: "2026-12-10", lab: "Beta Labs", markers: [], createdAt: 1 }] }) }));
vi.mock("../src/hooks/useSupplements", () => ({ useSupplements: () => ({ loaded: true, failed: false, tick: async () => {}, list: [
  { id: "s1", name: "vitamin d3", dose: { amount: 1, unit: "capsule" }, taken: { "2026-12-12": "08:00" }, schedule: { type: "daily" } },
  { id: "s2", name: "zinc", dose: { amount: 1, unit: "capsule" }, taken: { "2026-12-10": "09:00" }, schedule: { type: "daily" } }] }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const Water = (await import("../src/components/WaterHistory.jsx")).default;
const Mind = (await import("../src/components/MeditationHistory.jsx")).default;
const Health = (await import("../src/components/health/HealthHistory.jsx")).default;
const Supp = (await import("../src/components/health/SupplementHistory.jsx")).default;

let root, host;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const sw = <button data-testid="sw" type="button">switcher</button>;
const mount = async (El) => {
  await act(async () => { root.render(<MemoryRouter>{createElement(El, { switcher: sw })}</MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
};
const type = async (input, v) => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, v); input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); }); };
const TABS = [["hydration", Water, "250", "2026-12-10"], ["mind", Mind, "25 min", "2026-12-10"], ["health", Health, "Beta", "2026-12-10"], ["supplements", Supp, "zinc", "2026-12-10"]];

describe("History toolbar and day cards are the same on every tab", () => {
  const shapes = {};
  it.each(TABS)("%s: toolbar and card structure", async (name, El) => {
    await mount(El);
    const h = host.querySelector('[data-testid="history-header"]');
    expect(h.children[0].querySelector("h1").textContent).toBe("History");
    expect(h.children[0].querySelector('input[type="date"]')).not.toBeNull(); // date-filter pill, top right
    expect(h.children[1].querySelector('[data-testid="sw"]')).not.toBeNull(); // switcher, then the count
    expect(h.children[1].querySelector('[data-testid="history-count"]')).not.toBeNull();
    const search = host.querySelector('input[type="search"]');
    expect(search.placeholder).toMatch(/^Search .* or dates \(e\.g\. 2026-11\)$/);
    const cards = host.querySelectorAll('[data-testid="history-day"]');
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector("header").children).toHaveLength(2); // date left, summary right
    expect(cards[0].querySelector("header").className).toBe("flex justify-between bg-gray-100 px-3 py-2 text-sm font-medium dark:bg-gray-800");
    expect(cards[0].querySelectorAll('[data-testid="history-row"]').length).toBeGreaterThan(0);
    expect(cards[0].querySelector("[class*=h-1\\.5]")).toBeNull(); // no progress bar
    shapes[name] = { toolbar: h.outerHTML.replace(/>[^<]*</g, "><").replace(/ (aria-label|placeholder|value)="[^"]*"/g, ""), card: cards[0].className };
  });
  it("the toolbar markup and card class are identical across the four tabs", () => {
    const vals = Object.values(shapes);
    expect(vals).toHaveLength(4);
    for (const v of vals) { expect(v.toolbar).toBe(vals[0].toolbar); expect(v.card).toBe(vals[0].card); }
  });
  it.each(TABS)("%s: search narrows the days", async (name, El, term) => {
    await mount(El);
    await type(host.querySelector('input[type="search"]'), term);
    const cards = host.querySelectorAll('[data-testid="history-day"]');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThan(2);
    await type(host.querySelector('input[type="search"]'), "no-such-thing-zzz");
    expect(host.querySelectorAll('[data-testid="history-day"]')).toHaveLength(0);
    expect(host.textContent).toMatch(/match your search/);
  });
  it.each(TABS)("%s: the date filter shows one day and clears", async (name, El, _t, date) => {
    await mount(El);
    await type(host.querySelector('input[type="date"]'), date);
    expect(host.querySelectorAll('[data-testid="history-day"]')).toHaveLength(1);
    await act(async () => { host.querySelector('button[aria-label="Show all dates"]').click(); });
    expect(host.querySelectorAll('[data-testid="history-day"]')).toHaveLength(2);
  });
});
