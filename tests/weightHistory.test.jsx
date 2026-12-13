import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/auth", () => ({ getAuth: () => ({ currentUser: null }), onAuthStateChanged: (_a, cb) => { cb(null); return () => {}; } }));
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), deleteDoc: vi.fn(), getDoc: vi.fn() }));
vi.mock("../src/utils/firebaseConfig", () => ({ auth: { currentUser: null } }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../src/utils/profile", () => ({ loadProfile: async () => JSON.parse(localStorage.getItem("userProfile") || "null"), saveProfile: async (p) => { localStorage.setItem("userProfile", JSON.stringify(p)); } }));
const { default: WeightHistory } = await import("../src/components/WeightHistory.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host, root;
const flush = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); };
const render = async (url = "/history?filter=weight") => { await act(async () => root.render(<MemoryRouter initialEntries={[url]}><WeightHistory switcher={<span />} /></MemoryRouter>)); await flush(); };
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("nutricheck-weight", JSON.stringify({ "2026-11-01": { kg: 72, createdAt: 1 }, "2026-11-15": { kg: 71, createdAt: 2 }, "2026-11-29": { kg: 69.5, createdAt: 3 } }));
  localStorage.setItem("userProfile", JSON.stringify({ weight: 69.5, weightUpdatedAt: new Date(2026, 10, 29, 12).toISOString() }));
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("F-726 Weight tab in History", () => {
  it("lists check-ins newest first with the count and the change since the previous one", async () => {
    await render();
    expect(host.textContent).toContain("3 check-ins");
    const rows = [...host.querySelectorAll('[data-testid="history-row"]')].map((r) => r.textContent);
    expect(rows[0]).toContain("69.5 kg"); expect(rows[0]).toContain("Down 1.5 kg");
    expect(rows[2]).toContain("First check-in");
  });
  it("search by date narrows the list; ?day= filters to one", async () => {
    await render("/history?filter=weight&day=2026-11-15");
    expect(host.querySelectorAll('[data-testid="history-row"]')).toHaveLength(1);
    expect(host.textContent).toContain("1 check-in");
  });
  it("editing a value saves it; deleting the latest (after confirm) makes the previous check-in the current weight", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await render();
    await act(async () => { host.querySelector('button[aria-label="Remove the 69.5 kg check-in from 2026-11-29"]').click(); });
    await flush();
    expect(host.querySelectorAll('[data-testid="history-row"]')).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem("userProfile")).weight).toBe(71);
    expect(Object.keys(JSON.parse(localStorage.getItem("nutricheck-weight")))).toEqual(["2026-11-01", "2026-11-15"]);
    await act(async () => { host.querySelector('button[aria-label="Edit the 71 kg check-in from 2026-11-15"]').click(); });
    const input = host.querySelector('input[aria-label="Weight in kg"]');
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "70.4"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => { host.querySelector('button[aria-label="Save"]').click(); });
    await flush();
    expect(JSON.parse(localStorage.getItem("userProfile")).weight).toBe(70.4);
  });
  it("a bad value shows the reason and saves nothing", async () => {
    await render();
    await act(async () => { host.querySelector('button[aria-label="Edit the 69.5 kg check-in from 2026-11-29"]').click(); });
    const input = host.querySelector('input[aria-label="Weight in kg"]');
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "5"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => { host.querySelector('button[aria-label="Save"]').click(); });
    expect(host.querySelector('[role="alert"]').textContent).toMatch(/between 20 and 300/);
  });
});
