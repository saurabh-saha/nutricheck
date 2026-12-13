// F-702 (CTO decision after S01): the food edit sheet no longer renames. Amount/unit rescale locally, meal/day save, delete works.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const gemini = vi.fn();
vi.mock("../src/utils/gemini.jsx", () => ({ getDishSuggestionsFromGemini: (...a) => gemini(...a), OFFLINE_MESSAGE: "" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const { default: FoodEditSheet } = await import("../src/components/FoodEditSheet.jsx");

const entry = { id: "e1", dish: "250 g of paneer", meal: "lunch", date: "2026-01-01", nutrition: { calories: 725, protein: 45, carbs: 3, fat: 58, fiber: 0 }, per100g: { calories: 290, protein: 18, carbs: 1.2, fat: 23 }, unitGrams: { bowl: 200, g: 1 }, defaultUnit: "g" };
let root, host, onSave, onDelete;
beforeEach(() => { gemini.mockReset(); onSave = vi.fn(async () => true); onDelete = vi.fn(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; vi.restoreAllMocks(); });

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
const btn = (re) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()) || re.test(b.getAttribute("aria-label") || ""));
const setInput = async (el, value) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value); el.dispatchEvent(new Event("input", { bubbles: true })); });
const open = async (props = {}) => { await act(async () => { root.render(<FoodEditSheet entry={entry} onClose={() => {}} onSave={onSave} onDelete={onDelete} {...props} />); }); await tick(); };

describe("F-702: the food name is read-only in the edit sheet", () => {
  it("shows the name as plain text with a hint, and no text input for it", async () => {
    await open();
    expect(document.querySelector('[data-testid="food-name"]').textContent).toBe("paneer");
    expect(document.body.textContent).toContain("To change the food, delete this entry and add a new one.");
    expect(document.querySelector("input[required][type='text'], input:not([type])")).toBeNull();
  });
  it("amount changes rescale kcal and macros locally from the entry's own data, with no AI call", async () => {
    await open();
    await setInput(document.querySelector('input[aria-label="Amount"]'), "100");
    expect(document.body.textContent).toContain("290");
    await act(async () => { btn(/^Save$/).click(); });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].dish).toBe("100 g of paneer");
    expect(onSave.mock.calls[0][0].nutrition.calories).toBe(290);
    expect(gemini).not.toHaveBeenCalled();
  });
  it("unit changes keep the weight and rescale (1 bowl = 200 g = 580 kcal)", async () => {
    await open();
    await act(async () => { btn(/^bowl$/i).click(); });
    expect(document.querySelector('input[aria-label="Amount"]').value).toBe("1.25");
    expect(onSave).not.toHaveBeenCalled();
    expect(gemini).not.toHaveBeenCalled();
  });
  it("meal and day changes save with the same name and numbers", async () => {
    await open();
    await act(async () => { btn(/^Dinner$/).click(); });
    await setInput(document.querySelector('input[type="date"]'), "2026-01-02");
    await act(async () => { btn(/^Save$/).click(); });
    const saved = onSave.mock.calls[0][0];
    expect(saved).toMatchObject({ meal: "dinner", date: "2026-01-02", dish: "250 g of paneer" });
    expect(saved.nutrition.calories).toBe(725);
    expect(document.querySelector('input[type="date"]').max).toBeTruthy();
  });
  it("a failed save keeps the sheet open with a reason and a Try again that works", async () => {
    onSave.mockResolvedValueOnce(false);
    await open();
    await act(async () => { btn(/^Save$/).click(); });
    await tick();
    const alert = document.querySelector('[role="alert"]');
    expect(alert.textContent).toContain("Couldn't save that change");
    const retry = btn(/Try again/);
    expect(retry.className).toMatch(/min-h-11/);
    await act(async () => { retry.click(); });
    await tick();
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });
  it("Save is never disabled without a reason on screen", async () => {
    await open();
    await setInput(document.querySelector('input[aria-label="Amount"]'), "0");
    const save = btn(/^Save$/);
    expect(save.disabled).toBe(true);
    expect(document.querySelector("#save-reason").textContent.length).toBeGreaterThan(5);
  });
  it("Delete still asks first and then deletes", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await open();
    await act(async () => { btn(/^Delete$/).click(); });
    expect(window.confirm).toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalledWith(entry);
  });
});
