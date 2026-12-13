import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const { default: MealsCard } = await import("../src/components/MealsCard.jsx");
const { readCollapsed, countText } = await import("../src/utils/mealCollapse.js");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const e = (id, meal, kcal) => ({ id, meal, dish: `Dish ${id}`, nutrition: { calories: kcal, protein: 1, carbs: 1, fat: 1 } });
const base = [e("a", "snack", 500), e("b", "snack", 955), e("c", "lunch", 300)];

let host, root;
const render = async (entries) => { await act(async () => { root.render(<MealsCard entries={entries} onAdd={() => {}} intake={{}} />); }); };
const toggleBtn = (label) => host.querySelector(`button[aria-controls="meal-list-${label}"]`);
const click = async (el) => { await act(async () => { el.click(); }); };

beforeEach(() => { localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("F-701 meal sections collapse", () => {
  it("is expanded by default, with aria-expanded and a 44 px header", async () => {
    await render(base);
    const t = toggleBtn("snack");
    expect(t.getAttribute("aria-expanded")).toBe("true");
    expect(t.className).toMatch(/min-h-11/);
    expect(host.textContent).toContain("Dish a");
    expect(host.textContent).not.toContain("items");
  });
  it("collapsing hides the list, keeps name, kcal, Add and shows the count", async () => {
    await render(base);
    await click(toggleBtn("snack"));
    const t = toggleBtn("snack");
    expect(t.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById("meal-list-snack").hidden).toBe(true);
    expect(t.textContent).toContain("Snack");
    expect(t.textContent).toContain("1455 kcal");
    expect(t.textContent).toContain("2 items");
    expect(host.querySelector('button[aria-label="Add to Snack"]')).not.toBeNull();
    expect(toggleBtn("lunch").getAttribute("aria-expanded")).toBe("true");
    await click(t);
    expect(document.getElementById("meal-list-snack").hidden).toBe(false);
  });
  it("is remembered per meal on this device", async () => {
    await render(base);
    await click(toggleBtn("snack"));
    expect(readCollapsed()).toEqual({ snack: true });
    act(() => root.unmount()); root = createRoot(host);
    await render(base);
    expect(toggleBtn("snack").getAttribute("aria-expanded")).toBe("false");
    expect(toggleBtn("lunch").getAttribute("aria-expanded")).toBe("true");
  });
  it("adding an entry to a collapsed meal expands it; other changes do not", async () => {
    await render(base);
    await click(toggleBtn("snack"));
    await render([...base, e("d", "snack", 100)]);
    expect(toggleBtn("snack").getAttribute("aria-expanded")).toBe("true");
    expect(readCollapsed()).toEqual({});
    await click(toggleBtn("snack"));
    await render([e("x", "snack", 1), e("y", "snack", 1), e("z", "snack", 1), e("w", "snack", 1)]); // another day, not an add
    expect(toggleBtn("snack").getAttribute("aria-expanded")).toBe("false");
  });
  it("count text", () => { expect(countText(1)).toBe("1 item"); expect(countText(6)).toBe("6 items"); });
});
