import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("../src/utils/gemini.jsx", () => ({
  getMissFixes: vi.fn(async () => [
    { name: "Sprouts chaat", meal: "snack", quantity: 1, unit: "bowl", why: "+8 g fiber" },
    { name: "Roasted chana", meal: "snack", quantity: 50, unit: "g", why: "+4 g fiber" },
  ]),
}));
const { default: MissesCard } = await import("../src/components/MissesCard.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const pad = (n) => String(n).padStart(2, "0");
const day = (i) => { const d = new Date(); d.setDate(d.getDate() - i); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const history = [1, 2, 3].map((i) => ({ date: day(i), nutrition: { calories: 1500, protein: 10, fiber: 3 } }));
const intake = { calories: 2000, protein: 100, fiber: 28 };

let host, root;
const mount = async () => { await act(async () => { root.render(<MissesCard history={history} loaded intake={intake} onAddFix={() => {}} />); }); await act(async () => {}); };
const btn = (label) => [...host.querySelectorAll(`button[aria-label="${label}"]`)];
const click = async (el) => { await act(async () => { el.click(); }); };
const showAgain = () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Show again");

beforeEach(() => { localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("F-700 Needs attention card can be hidden", () => {
  it("shows both alerts and both suggestions, each with a hide control of at least 44 px", async () => {
    await mount();
    expect(host.textContent).toContain("Fiber is low");
    expect(btn("Hide this alert")).toHaveLength(2);
    expect(btn("Hide this suggestion")).toHaveLength(2);
    for (const b of [...btn("Hide this alert"), ...btn("Hide this suggestion")]) {
      expect(b.className).toMatch(/min-h-11/);
      expect(b.className).toMatch(/min-w-11/);
    }
  });
  it("hiding one suggestion removes just it, says '1 hidden', and Show again brings it back", async () => {
    await mount();
    await click(btn("Hide this suggestion")[0]);
    expect(host.textContent).not.toContain("Sprouts chaat");
    expect(host.textContent).toContain("Roasted chana");
    expect(host.textContent).toContain("1 hidden.");
    await click(showAgain());
    expect(host.textContent).toContain("Sprouts chaat");
    expect(host.textContent).not.toContain("hidden.");
  });
  it("hiding all alerts removes the card, leaving just the Show again line", async () => {
    await mount();
    await click(btn("Hide this alert")[0]);
    expect(host.querySelectorAll("li")).toHaveLength(1);
    await click(btn("Hide this alert")[0]);
    expect(host.querySelector("section")).toBeNull();
    expect(host.textContent).toContain("2 hidden.");
    await click(showAgain());
    expect(host.querySelector("section")).not.toBeNull();
  });
  it("the hide survives a reload (per device) and an expired one is ignored", async () => {
    await mount();
    await click(btn("Hide this alert")[0]);
    act(() => root.unmount()); root = createRoot(host);
    await mount();
    expect(host.querySelectorAll("li")).toHaveLength(1);
    const h = JSON.parse(localStorage.getItem("missHides"));
    for (const k of Object.keys(h.alerts)) h.alerts[k] = Date.now() - 1;
    localStorage.setItem("missHides", JSON.stringify(h));
    act(() => root.unmount()); root = createRoot(host);
    await mount();
    expect(host.querySelectorAll("li")).toHaveLength(2);
  });
});
