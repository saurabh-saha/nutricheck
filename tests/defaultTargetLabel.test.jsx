import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
const { DaySummary } = await import("../src/pages/NutritionTracker.jsx");

const render = (isDefault) => renderToStaticMarkup(
  <MemoryRouter><DaySummary summary={{ calories: 105 }} intake={{ calories: 2000, protein: 100, carbs: 200, fat: 60, fiber: 28 }} isDefault={isDefault} /></MemoryRouter>);

describe("F-505: the Nutrition ring labels a default target", () => {
  it("with no goal set the target says default and 'No daily goal yet' like the Home tile, with a link to set it", () => {
    const out = render(true);
    expect(out).toContain("2,000 kcal (default)");
    expect(out).toContain("No daily goal yet");
    expect(out).toContain("Set your goal");
  });
  it("with a goal set there is no default label", () => {
    const out = render(false);
    expect(out).toContain("2,000 kcal");
    expect(out).not.toMatch(/default|No daily goal yet/);
  });
});
