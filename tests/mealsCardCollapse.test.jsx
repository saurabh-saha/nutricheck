import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const { default: MealsCard } = await import("../src/components/MealsCard.jsx");
const { readChoices, countText } = await import("../src/utils/mealCollapse.js");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const e = (id, meal, kcal) => ({ id, meal, dish: `Dish ${id}`, nutrition: { calories: kcal, protein: 1, carbs: 1, fat: 1 } });
const base = [e("a", "snack", 500), e("b", "snack", 955), e("c", "lunch", 300)];

let host, root;
const render = async (entries) => { await act(async () => { root.render(<MealsCard entries={entries} onAdd={() => {}} intake={{}} />); }); };
const toggleBtn = (label) => host.querySelector(`button[aria-controls="meal-list-${label}"]`);
const click = async (el) => { await act(async () => { el.click(); }); };

beforeEach(() => { localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("F-701b meal sections: collapsed by default", () => {
  it("every meal with entries is collapsed on load (aria-expanded false, 44 px header), with name, kcal, count and Add", async () => {
    await render(base);
    for (const k of ["snack", "lunch"]) {
      const t = toggleBtn(k);
      expect(t.getAttribute("aria-expanded")).toBe("false");
      expect(t.className).toMatch(/min-h-11/);
      expect(document.getElementById(`meal-list-${k}`).hidden).toBe(true);
    }
    const snack = toggleBtn("snack");
    expect(snack.textContent).toContain("Snack");
    expect(snack.textContent).toContain("1455 kcal");
    expect(snack.textContent).toContain("2 items");
    expect(toggleBtn("lunch").textContent).toContain("1 item");
    expect(host.querySelector('button[aria-label="Add to Snack"]')).not.toBeNull();
  });
  it("a meal with no entries is a plain header: no toggle, no chevron, 'Nothing yet', and Add", async () => {
    await render(base);
    expect(toggleBtn("breakfast")).toBeNull();
    expect(toggleBtn("dinner")).toBeNull();
    expect(host.textContent).toContain("Breakfast");
    expect(host.textContent).toContain("Nothing yet");
    expect(host.querySelectorAll("svg.lucide-chevron-down")).toHaveLength(2); // only snack and lunch have a chevron
    expect(host.querySelector('button[aria-label="Add to Breakfast"]')).not.toBeNull();
  });
  it("expanding shows the list; collapsing again hides it", async () => {
    await render(base);
    await click(toggleBtn("snack"));
    expect(toggleBtn("snack").getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("meal-list-snack").hidden).toBe(false);
    expect(host.textContent).toContain("Dish a");
    expect(toggleBtn("lunch").getAttribute("aria-expanded")).toBe("false");
    await click(toggleBtn("snack"));
    expect(document.getElementById("meal-list-snack").hidden).toBe(true);
  });
  it("only explicit choices are stored, per meal on this device", async () => {
    await render(base);
    expect(readChoices()).toEqual({});
    await click(toggleBtn("snack"));
    expect(readChoices()).toEqual({ snack: true });
    act(() => root.unmount()); root = createRoot(host);
    await render(base);
    expect(toggleBtn("snack").getAttribute("aria-expanded")).toBe("true");
    expect(toggleBtn("lunch").getAttribute("aria-expanded")).toBe("false");
    await click(toggleBtn("snack")); // an explicit collapse is remembered too
    expect(readChoices()).toEqual({ snack: false });
  });
  it("adding an entry to a collapsed meal expands it; other changes do not", async () => {
    await render(base);
    await render([...base, e("d", "snack", 100)]);
    expect(toggleBtn("snack").getAttribute("aria-expanded")).toBe("true");
    expect(readChoices()).toEqual({ snack: true });
    await click(toggleBtn("snack"));
    await render([e("x", "snack", 1), e("y", "snack", 1), e("z", "snack", 1), e("w", "snack", 1)]); // another day, not an add
    expect(toggleBtn("snack").getAttribute("aria-expanded")).toBe("false");
  });
  it("count text", () => { expect(countText(1)).toBe("1 item"); expect(countText(6)).toBe("6 items"); });
});

describe("F-720 arriving from a goal dot opens the meals", () => {
  it("openAll shows every meal open without storing a choice; the first toggle hands control back", async () => {
    await act(async () => { root.render(<MealsCard entries={base} onAdd={() => {}} intake={{}} openAll />); });
    for (const k of ["snack", "lunch"]) expect(toggleBtn(k).getAttribute("aria-expanded")).toBe("true");
    expect(readChoices()).toEqual({});
    await click(toggleBtn("lunch"));
    expect(toggleBtn("lunch").getAttribute("aria-expanded")).toBe("false");
  });
});
