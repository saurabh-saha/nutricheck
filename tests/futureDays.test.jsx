import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", () => ({ getAuth: () => ({ currentUser: null }) }));
const { default: DateChip } = await import("../src/components/DateChip.jsx");
const { formatDate, getTodayDate } = await import("../src/utils/nutritionTracker.js");

const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return formatDate(d); };

describe("F-432/F-433 correction: future days can be viewed, never written", () => {
  it("the Body chip with ahead=28 allows picking up to 28 days after today", () => {
    const out = renderToStaticMarkup(<DateChip value={getTodayDate()} onChange={() => {}} ahead={28} />);
    expect(out).toContain(`max="${inDays(28)}"`);
  });
  it("a logging chip (ahead=0) stops at today", () => {
    expect(renderToStaticMarkup(<DateChip value={getTodayDate()} onChange={() => {}} />)).toContain(`max="${getTodayDate()}"`);
  });
});
