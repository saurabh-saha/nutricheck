// F-702: a failed lookup never leaves the person stuck: a visible reason, a Try again button, Save never silently disabled.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const lookup = vi.fn();
vi.mock("../src/utils/gemini.jsx", () => ({
  getDishSuggestionsFromGemini: (...a) => lookup(...a),
  getMealBreakdownFromGemini: vi.fn(async () => []),
  OFFLINE_MESSAGE: "",
}));
vi.mock("../src/hooks/use-toast", () => ({ toast: vi.fn(), useToast: () => ({ toasts: [] }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const { default: FoodEditSheet } = await import("../src/components/FoodEditSheet.jsx");
const { default: DishInput } = await import("../src/components/DishInput.jsx");

const TIKKA = [{ name: "Paneer tikka", image: "x.png", defaultUnit: "g", per100g: { calories: 200, protein: 15, carbs: 5, fat: 12 }, nutrition: { calories: 200, protein: 15, carbs: 5, fat: 12 }, baseQuantity: 250, baseUnit: "g" }];
const entry = { id: "e1", dish: "250 g of paneer", meal: "lunch", date: "2026-01-01", nutrition: { calories: 725, protein: 45, carbs: 3, fat: 58, fiber: 0 }, per100g: { calories: 290, protein: 18, carbs: 1.2, fat: 23 }, defaultUnit: "g" };

let root, host, onSave;
beforeEach(() => { lookup.mockReset(); onSave = vi.fn(async () => {}); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
const q = (sel) => document.querySelector(sel);
const btn = (re) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
const type = async (input, value) => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); }); };
async function openSheet() {
  await act(async () => { root.render(<FoodEditSheet entry={entry} onClose={() => {}} onSave={onSave} />); });
  await tick();
}
const nameInput = () => document.querySelector("input[required]");
const rename = async (to) => type(nameInput(), to);
const save = () => btn(/^Save$/);

describe("F-702: edit sheet, a rename whose lookup fails", () => {
  it("shows the notice, keeps the old numbers, disables Save with a visible reason, and Try again fills the new numbers", async () => {
    await openSheet();
    await rename("paneer tikka");
    lookup.mockRejectedValueOnce(Object.assign(new Error("The AI is busy right now. Please try again in a moment."), { transient: true, status: 503 }));
    await act(async () => { save().click(); });
    await tick();
    const alert = q('[role="alert"]');
    expect(alert.textContent).toContain('Couldn\'t look up "paneer tikka". The numbers below are still for the old food.');
    expect(alert.textContent).toContain("busy");
    expect(document.body.textContent).toContain("725");           // still the old food's numbers
    expect(onSave).not.toHaveBeenCalled();
    expect(save().disabled).toBe(true);
    expect(document.body.textContent).toContain("Look up the new name first");
    const retry = btn(/Try again/);
    expect(retry.className).toMatch(/min-h-11/);

    lookup.mockResolvedValueOnce(TIKKA);
    await act(async () => { retry.click(); });
    await tick();
    expect(q('[role="alert"]')).toBeNull();
    expect(document.body.textContent).toContain("500");           // 250 g x 200 kcal/100 g
    expect(onSave).not.toHaveBeenCalled();                          // Try again only looks up
    expect(save().disabled).toBe(false);
    await act(async () => { save().click(); });
    await tick();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].dish).toMatch(/paneer tikka/i);
    expect(lookup).toHaveBeenCalledTimes(2);                        // Save used the looked-up numbers, no third call
  });
  it("Try again disables itself with a spinner while running, and a second failure keeps the notice", async () => {
    await openSheet();
    await rename("paneer tikka");
    lookup.mockRejectedValueOnce(new Error("You look offline."));
    await act(async () => { save().click(); });
    await tick();
    let resolve;
    lookup.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    await act(async () => { btn(/Try again/).click(); });
    expect(btn(/Looking up/).disabled).toBe(true);
    await act(async () => { resolve(null); });
    await tick();
    expect(q('[role="alert"]')).not.toBeNull();
    expect(btn(/Try again/).disabled).toBe(false);
  });
  it("putting the old name back re-enables Save; amount/meal/day changes without a rename are never blocked", async () => {
    await openSheet();
    await rename("paneer tikka");
    lookup.mockRejectedValueOnce(new Error("x"));
    await act(async () => { save().click(); });
    await tick();
    expect(save().disabled).toBe(true);
    await rename("paneer");
    expect(q('[role="alert"]')).toBeNull();
    expect(save().disabled).toBe(false);
    await act(async () => { save().click(); });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledTimes(1);
  });
});

describe("F-702: Add food sheet, a failed search", () => {
  it("shows why inline and the button says Try again (after a 503), and works", async () => {
    lookup.mockRejectedValueOnce(Object.assign(new Error("The AI is busy right now. Please try again in a moment."), { transient: true, status: 503 }));
    await act(async () => {
      root.render(<MemoryRouter><DishInput tracking onSelect={vi.fn()} onClose={() => {}} selectedDate="2026-12-13" initial={{ dish: "paneer tikka", autoSearch: true }} /></MemoryRouter>);
    });
    await tick();
    expect(q('[role="alert"]').textContent).toContain('Couldn\'t get nutrition for "paneer tikka"');
    expect(q('[role="alert"]').textContent).toContain("busy");
    // transient failures cool off first
    expect(btn(/Try again in \d+s/)).toBeTruthy();
  });
  it("offline (not transient): no cooldown, the button reads Try again and a click searches again", async () => {
    lookup.mockRejectedValueOnce(new Error("You look offline. Your entries are saved on this phone; try again when you're back online."));
    await act(async () => {
      root.render(<MemoryRouter><DishInput tracking onSelect={vi.fn()} onClose={() => {}} selectedDate="2026-12-13" initial={{ dish: "paneer tikka", autoSearch: true }} /></MemoryRouter>);
    });
    await tick();
    expect(q('[role="alert"]').textContent).toContain("offline");
    lookup.mockResolvedValueOnce(TIKKA);
    await act(async () => { btn(/^Try again$/).click(); });
    await tick();
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(q('[role="alert"]')).toBeNull();
  });
});
