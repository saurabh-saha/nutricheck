// F-728: the Goals page groups are collapsible, collapsed by default, and open for a goal named in the URL.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn(), getDoc: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
const g = (id, label, state) => ({ id, label, state, sentence: label, title: label, result: "r", route: `/${id}`, area: id, visual: { type: "dots", days: [] }, streak: 0 });
const goals = [g("water", "Water", "slipping"), g("cal", "Calories", "onTrack"), g("sup", "Supplements", "onTrack"), g("mind", "Mind", "done"), g("training", "Training", "waiting")];
vi.mock("../src/hooks/useGoalTracker", () => ({
  useGoalTracker: () => ({ loading: false, unset: false, profile: {}, sup: {}, tracker: { goals, summary: { headline: "h", sub: "s", counts: { slipping: 1, onTrack: 2, done: 1, waiting: 1 }, good: 3, total: 5, worst: { label: "Water" } } } }),
  readSeen: () => ({}), writeSeen: () => {}, takeDoses: () => {},
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView = vi.fn();
const { default: GoalTracker } = await import("../src/pages/GoalTracker.jsx");

let host, root;
const mount = async (url = "/goals") => { await act(async () => { root.render(<MemoryRouter initialEntries={[url]}><GoalTracker /></MemoryRouter>); }); };
const group = (k) => host.querySelector(`[data-group="${k}"]`);
const toggle = (k) => group(k).querySelector("button[aria-controls]");
const click = async (el) => act(async () => { el.click(); });
beforeEach(() => { localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("F-728 Goals page groups", () => {
  it("F-734: every group is a collapsed card (accent bar, state icon, 44 px toggle, no cards) with a row of goal chips instead of the names line", async () => {
    await mount();
    expect([...host.querySelectorAll('[data-testid="goal-group"]')].map((s) => s.dataset.group)).toEqual(["attention", "waiting", "onTrack", "done"]);
    for (const s of host.querySelectorAll('[data-testid="goal-group"]')) {
      const t = s.querySelector("button[aria-controls]");
      expect(t.getAttribute("aria-expanded")).toBe("false");
      expect(t.className).toMatch(/min-h-11/);
      expect(s.querySelector('[data-testid="group-accent"]')).toBeTruthy();
      expect(s.querySelector('[data-testid="group-icon"] svg')).toBeTruthy();
      expect(s.querySelector("[data-goal]")).toBeNull();
      expect(s.querySelector('[data-testid="group-summary"]')).toBeNull();
    }
    const chips = [...group("onTrack").querySelectorAll('[data-testid="goal-chip"]')];
    expect(chips.map((c) => c.textContent.startsWith(["Calories", "Supplements"][chips.indexOf(c)]))).toEqual([true, true]);
    expect(chips.map((c) => c.getAttribute("aria-label"))).toEqual(["Calories, On track. Open", "Supplements, On track. Open"]);
    expect(host.querySelector("[data-testid=group-chips]").className).toMatch(/flex-wrap/);
    expect(host.textContent).not.toMatch(/\(\d\)|· \d/); // no counts in headings
  });
  it("F-734: the group icons differ per state, and the chevron has a reduced-motion guard", async () => {
    await mount();
    const icons = ["attention", "waiting", "onTrack", "done"].map((k) => group(k).querySelector('[data-testid="group-icon"]').className);
    expect(new Set(icons).size).toBe(4);
    expect(group("attention").querySelector("[data-testid=group-accent]").className).toMatch(/bg-rose-500/);
    expect(group("onTrack").querySelector("[data-testid=group-accent]").className).toMatch(/bg-emerald-500/);
    expect(group("onTrack").querySelector("button > svg").getAttribute("class")).toMatch(/motion-reduce:transition-none/);
  });
  it("F-734: tapping a chip opens its group at that goal (not saved), scrolls and focuses the card", async () => {
    await mount();
    await act(async () => { group("onTrack").querySelectorAll('[data-testid="goal-chip"]')[1].click(); });
    expect(toggle("onTrack").getAttribute("aria-expanded")).toBe("true");
    expect(group("onTrack").querySelector('[data-goal="sup"]')).toBeTruthy();
    expect(group("done").querySelector("button[aria-controls]").getAttribute("aria-expanded")).toBe("false");
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(localStorage.getItem("goalGroupsOpen")).toBeNull();
    expect(group("onTrack").querySelector('[data-testid="group-chips"]')).toBeNull(); // the chips give way to the cards
  });
  it("toggling opens the cards, hides the summary, and the choice is remembered; closing is remembered too", async () => {
    await mount();
    await click(toggle("onTrack"));
    expect(toggle("onTrack").getAttribute("aria-expanded")).toBe("true");
    expect(group("onTrack").querySelectorAll("[data-goal]")).toHaveLength(2);
    expect(group("onTrack").querySelector('[data-testid="group-summary"]')).toBeNull();
    expect(JSON.parse(localStorage.getItem("goalGroupsOpen"))).toEqual({ onTrack: true });
    act(() => root.unmount()); root = createRoot(host);
    await mount();
    expect(toggle("onTrack").getAttribute("aria-expanded")).toBe("true");
    expect(toggle("attention").getAttribute("aria-expanded")).toBe("false"); // others stay collapsed
    await click(toggle("onTrack"));
    expect(JSON.parse(localStorage.getItem("goalGroupsOpen"))).toEqual({ onTrack: false });
  });
  it("a goal named in the hash or ?goal= opens its group (only that one) and scrolls to it", async () => {
    await mount("/goals#cal");
    expect(toggle("onTrack").getAttribute("aria-expanded")).toBe("true");
    expect(group("onTrack").querySelector('[data-goal="cal"]')).toBeTruthy();
    expect(group("done").querySelector("button[aria-controls]").getAttribute("aria-expanded")).toBe("false");
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(localStorage.getItem("goalGroupsOpen")).toBeNull(); // arriving does not change the saved choices
  });
  it("?goal=mind opens Done; a goal that does not exist opens nothing", async () => {
    await mount("/goals?goal=mind");
    expect(group("done").querySelector("button[aria-controls]").getAttribute("aria-expanded")).toBe("true");
    act(() => root.unmount()); root = createRoot(host);
    await mount("/goals#nothing");
    expect(host.querySelectorAll('[aria-expanded="true"]')).toHaveLength(0);
  });
});
