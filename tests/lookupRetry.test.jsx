// F-702 (Add food sheet): a failed search never leaves the person stuck: a visible reason and a working Try again.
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
const { default: DishInput } = await import("../src/components/DishInput.jsx");

const TIKKA = [{ name: "Paneer tikka", image: "x.png", defaultUnit: "g", per100g: { calories: 200, protein: 15, carbs: 5, fat: 12 }, nutrition: { calories: 200, protein: 15, carbs: 5, fat: 12 }, baseQuantity: 250, baseUnit: "g" }];

let root, host;
beforeEach(() => { lookup.mockReset(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
const q = (sel) => document.querySelector(sel);
const btn = (re) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));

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
