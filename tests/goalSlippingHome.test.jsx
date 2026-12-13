// F-732: a slipping goal on Home has no Hide button; other cards keep theirs; the header and deck agree.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), getDoc: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const { GoalTrackerView } = await import("../src/components/GoalTrackerView.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const g = (id, state, extra = {}) => ({ id, label: id[0].toUpperCase() + id.slice(1), state, sentence: id, title: id, result: "r", route: "/x", area: id, visual: { type: "dots", days: [] }, streak: 0, ...extra });
const summary = { good: 5, total: 9, counts: { almost: 3 }, worst: { label: "Water" }, headline: "", sub: "" };
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const mount = async (goals) => act(async () => { root.render(<MemoryRouter><GoalTrackerView goals={goals} summary={summary} newIds={new Set()} next="tomorrow" onSeen={() => {}} onSnooze={() => {}} onTake={() => {}} /></MemoryRouter>); });

describe("F-732 Home deck", () => {
  it("a slipping card has no Hide button; a new not-started card keeps Hide for 7 days", async () => {
    await mount([g("water", "slipping"), g("training", "notStarted")]);
    const hideBtns = [...host.querySelectorAll("button")].filter((b) => /^Hide /.test(b.getAttribute("aria-label") || ""));
    expect(hideBtns.map((b) => b.getAttribute("aria-label"))).toEqual(["Hide Training for 7 days"]);
    expect(host.textContent).not.toContain("Hide for a day");
  });
  it("with a slipping goal in the deck there is a card for it and the header names it; 'All caught up' is only the solo empty card", async () => {
    await mount([g("water", "slipping")]);
    expect(host.querySelector('[data-goal="water"]')).toBeTruthy();
    expect(host.querySelector('[data-testid="goal-header"]').textContent).not.toMatch(/on track/); // F-733: no summary line
    expect(host.textContent).not.toContain("All caught up");
  });
  it("no slipping goal and an empty deck: All caught up, one See all goals link", async () => {
    await mount([]);
    expect(host.textContent).toContain("All caught up");
    expect(host.querySelectorAll('a[href="/goals"]')).toHaveLength(1); // the header icon; the caught-up card has no duplicate
  });
});
