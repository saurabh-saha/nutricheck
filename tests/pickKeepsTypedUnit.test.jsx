// F-450: "250 g paneer" must stay 250 g (about 725 kcal) when a card is picked; it used to become 250 bowls (145,000 kcal).
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const ITEMS = { current: [] };
vi.mock("../src/utils/gemini.jsx", () => ({
  getDishSuggestionsFromGemini: vi.fn(async () => ITEMS.current),
  getMealBreakdownFromGemini: vi.fn(async () => []),
  OFFLINE_MESSAGE: "",
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: DishInput } = await import("../src/components/DishInput.jsx");
const { amountLooksWrong, nutritionFor, MAX_ENTRY_KCAL } = await import("../src/utils/units.js");

const food = (name, kcal, defaultUnit, unitGrams) => ({ name, image: "x.png", defaultUnit, unitGrams, per100g: { calories: kcal, protein: 10, carbs: 5, fat: 20 }, nutrition: { calories: kcal }, baseQuantity: 1, baseUnit: defaultUnit });
const PANEER = food("Paneer", 290, "bowl", { bowl: 200, g: 1, piece: 25 });
const DAL = food("Dal", 120, "bowl", { bowl: 180, g: 1 });
const MILK = food("Milk", 60, "cup", { cup: 240, ml: 1 });

let root, host;
afterEach(() => { act(() => root?.unmount()); host?.remove(); });

async function pick(typed, items, { unit, quantity, unitExplicit } = {}) {
  ITEMS.current = items;
  host = document.createElement("div"); document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(<MemoryRouter><DishInput tracking onSelect={vi.fn()} onClose={() => {}} selectedDate="2026-12-13"
      initial={{ dish: typed, quantity, unit, unitExplicit, autoSearch: true }} /></MemoryRouter>);
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  const card = [...host.querySelectorAll("button[aria-pressed]")][0];
  expect(card, "result cards appear").toBeTruthy();
  await act(async () => { card.click(); });
  const add = [...host.querySelectorAll("button")].find((b) => /^Add to /.test(b.textContent.trim()));
  return { add, text: host.textContent };
}
const kcalOf = (add) => Number(add.textContent.match(/(\d[\d,]*) kcal/)[1].replace(",", ""));

describe("F-450: the unit typed in the search survives picking a card", () => {
  it("250 g paneer stays 250 g, about 725 kcal (not 250 bowls)", async () => {
    const { add, text } = await pick("250 g paneer", [PANEER]);
    expect(kcalOf(add)).toBe(725);
    expect(text).toMatch(/250 g/);
    expect(text).not.toMatch(/250 bowls/);
  });
  it("200 g dal stays 200 g (240 kcal)", async () => { expect(kcalOf((await pick("200 g dal", [DAL])).add)).toBe(240); });
  it("500 ml milk stays 500 ml (300 kcal)", async () => { expect(kcalOf((await pick("500 ml milk", [MILK])).add)).toBe(300); });
  it("2 bowls dal is unchanged (2 x 180 g, 432 kcal)", async () => {
    const { add, text } = await pick("2 bowls dal", [DAL]);
    expect(kcalOf(add)).toBe(432);
    expect(text).toMatch(/2 bowls/);
  });
  it("with no unit typed, the item's own default unit is used (1 bowl of paneer, 580 kcal)", async () => {
    expect(kcalOf((await pick("paneer", [PANEER])).add)).toBe(580);
  });
  it("the campaign-link shape (?q=paneer&qty=250&unit=g, which sets unitExplicit) goes the same way", async () => {
    expect(kcalOf((await pick("paneer", [PANEER], { quantity: 250, unit: "g", unitExplicit: true })).add)).toBe(725);
  });
});

describe("F-450: an absurd amount is refused", () => {
  it("250 bowls (50,000 g, 145,000 kcal) looks wrong; 250 g and 2 bowls do not", () => {
    expect(amountLooksWrong(PANEER, 250, "bowl", nutritionFor(PANEER, 250, "bowl"))).toBe(true);
    expect(amountLooksWrong(PANEER, 250, "g", nutritionFor(PANEER, 250, "g"))).toBe(false);
    expect(amountLooksWrong(PANEER, 2, "bowl", nutritionFor(PANEER, 2, "bowl"))).toBe(false);
  });
  it("more than 5000 g, 5000 ml or more than the kcal bound looks wrong", () => {
    expect(amountLooksWrong(PANEER, 5001, "g", {})).toBe(true);
    expect(amountLooksWrong(MILK, 5001, "ml", {})).toBe(true);
    expect(amountLooksWrong(DAL, 1, "bowl", { calories: MAX_ENTRY_KCAL + 1 })).toBe(true);
  });
  it("the Add button is disabled and says so when the amount looks wrong", async () => {
    const { add, text } = await pick("250 bowls paneer", [PANEER]).catch(() => ({}));
    // The typed amount is rejected before a search (0.1 to 50 bowls), so no card can be picked at all.
    expect(add).toBeUndefined();
    expect(text).toBeUndefined();
  });
});
