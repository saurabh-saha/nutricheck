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
  useGoalTracker: () => ({ loading: false, unset: false, profile: {}, sup: {}, tracker: { goals, summary: { headline: "h", sub: "s", counts: {}, good: 0, total: 5 } } }),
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
  it("order: attention, waiting, on track, done; every group collapsed with no cards, a 44 px toggle, and the goal names under the heading", async () => {
    await mount();
    expect([...host.querySelectorAll('[data-testid="goal-group"]')].map((s) => s.dataset.group)).toEqual(["attention", "new", "waiting", "onTrack", "done"].filter((k) => group(k)));
    expect(group("onTrack")).toBeTruthy();
    for (const s of host.querySelectorAll('[data-testid="goal-group"]')) {
      const t = s.querySelector("button[aria-controls]");
      expect(t.getAttribute("aria-expanded")).toBe("false");
      expect(t.className).toMatch(/min-h-11/);
      expect(s.querySelector("[data-goal]")).toBeNull();
    }
    expect(group("onTrack").querySelector('[data-testid="group-summary"]').textContent).toBe("Calories, Supplements");
    expect(group("onTrack").querySelector('[data-testid="group-summary"]').className).toMatch(/truncate/);
    expect(host.textContent).not.toMatch(/\(\d\)|· \d/); // no counts in headings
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
