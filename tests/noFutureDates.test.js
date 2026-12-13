import { describe, it, expect, vi } from "vitest";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", () => ({ getAuth: () => ({ currentUser: null }) }));
const { updateEntry, getTodayDate } = await import("../src/utils/nutritionTracker.js");
const { updateExercise } = await import("../src/utils/exerciseTracker.js");

const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

describe("F-432, F-433: a day after today is never saved", () => {
  it("a food entry", async () => { await expect(updateEntry("x", { date: tomorrow(), dish: "roti", nutrition: {} })).rejects.toThrow(/after today/); });
  it("an exercise entry", async () => { await expect(updateExercise("x", { date: tomorrow() })).rejects.toThrow(/after today/); });
  it("today is fine to compare", () => { expect(getTodayDate() < tomorrow()).toBe(true); });
});
