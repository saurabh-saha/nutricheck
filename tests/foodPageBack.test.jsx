// F-709: the Food page has exactly one back control (the header Back), no "< Your goals" link above the title.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: () => () => {} }));
vi.mock("react-firebase-hooks/auth", () => ({ useAuthState: () => [null, false] }));
vi.mock("../src/components/ProfileMenu", () => ({ default: () => null }));
vi.mock("../src/components/GuestBanner", () => ({ default: () => null }));
vi.mock("../src/hooks/useHealth", () => ({ useHealth: () => ({ loaded: true, consented: false, reports: [], markers: [], guidance: { cards: [], items: [] }, enabled: false }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
const { default: Food } = await import("../src/pages/Food.jsx");

let root, host;
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("F-709: Food page", () => {
  it("has the header Back and no in-page back link; the title follows the header with no empty element between", async () => {
    host = document.createElement("div"); document.body.append(host); root = createRoot(host);
    await act(async () => { root.render(<MemoryRouter initialEntries={["/nutrition/food"]}><Food /></MemoryRouter>); });
    expect(host.querySelectorAll('button[aria-label="Back"]')).toHaveLength(1);
    const backish = [...host.querySelectorAll("a,button")].filter((e) => /^(back|your goals|health|home)$/i.test(e.textContent.trim()) && e.getAttribute("aria-label") !== "NutriCheck home" && !e.closest("nav"));
    expect(backish.filter((e) => e.getAttribute("aria-label") !== "Back")).toHaveLength(0);
    const h1 = host.querySelector("h1");
    expect(h1.textContent).toBe("Food");
    expect(h1.parentElement.children).toHaveLength(1);
  });
});
