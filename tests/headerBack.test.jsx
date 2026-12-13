// F-709: one back control per page (the header Back), and it never does nothing: history when there is some, else the page's parent.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("../src/components/ProfileMenu", () => ({ default: () => null }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: Header } = await import("../src/components/Header.jsx");
const { parentRoute, ROUTES, GOAL_WEIGHT_PATH } = await import("../src/routes.js");

describe("parentRoute", () => {
  it("maps sub-pages to their logical parent and everything else to Home", () => {
    expect(parentRoute(ROUTES.food)).toBe(ROUTES.profile);
    expect(parentRoute(ROUTES.nutritionGoals)).toBe(ROUTES.profile);
    expect(parentRoute(ROUTES.healthGoals)).toBe(ROUTES.health);
    expect(parentRoute(ROUTES.bodyGoals)).toBe(ROUTES.body);
    expect(parentRoute(ROUTES.adminVideos)).toBe(ROUTES.admin);
    expect(parentRoute(ROUTES.profile, "?focus=weight&from=goal")).toBe(GOAL_WEIGHT_PATH);
    expect(parentRoute(ROUTES.profile)).toBe(ROUTES.home);
    expect(parentRoute(ROUTES.goals)).toBe(ROUTES.home);
    expect(parentRoute("/hydration")).toBe(ROUTES.home);
  });
});

let root, host;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); window.history.replaceState(null, ""); });
const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname}{l.search}{l.hash}</p>; };
const mount = async (entries, index) => { await act(async () => { root.render(<MemoryRouter initialEntries={entries} initialIndex={index}><Header /><Where /></MemoryRouter>); }); };
const back = () => host.querySelector('button[aria-label="Back"]');
const where = () => host.querySelector('[data-testid="where"]').textContent;

describe("F-709: the header Back", () => {
  it("is labelled Back, 44 px, and absent on Home", async () => {
    await mount(["/nutrition/food"], 0);
    expect(back().className).toMatch(/h-11/);
    expect(host.querySelectorAll('button[aria-label="Back"]')).toHaveLength(1);
    act(() => root.unmount()); root = createRoot(host);
    await mount(["/"], 0);
    expect(back()).toBeNull();
  });
  it("returns to the page the person came from when there is history", async () => {
    window.history.replaceState({ idx: 1 }, "");
    await mount(["/body", "/nutrition/food"], 1);
    await act(async () => { back().click(); });
    expect(where()).toBe("/body");
  });
  it("with no history (direct open or reload) goes to the page's parent, never nowhere", async () => {
    window.history.replaceState({ idx: 0 }, "");
    await mount(["/nutrition/food"], 0);
    await act(async () => { back().click(); });
    expect(where()).toBe("/profile");
    act(() => root.unmount()); root = createRoot(host);
    window.history.replaceState(null, "");
    await mount(["/health/goals"], 0);
    await act(async () => { back().click(); });
    expect(where()).toBe("/health");
    act(() => root.unmount()); root = createRoot(host);
    await mount(["/profile?focus=weight&from=goal"], 0);
    await act(async () => { back().click(); });
    expect(where()).toBe("/nutrition/goals#weight");
    act(() => root.unmount()); root = createRoot(host);
    await mount(["/hydration"], 0);
    await act(async () => { back().click(); });
    expect(where()).toBe("/");
  });
});

describe("F-709: no in-page back link under the header", () => {
  const read = (f) => readFileSync(join(globalThis.process.cwd(), "src/pages", f), "utf8");
  it.each(["Food.jsx", "HealthGoals.jsx", "GoalTracker.jsx", "ProfileNutrition.jsx", "Profile.jsx"])("%s has no ChevronLeft back link, so the header Back is the only back control", (f) => {
    const src = read(f);
    expect(src).not.toMatch(/ChevronLeft/);
    expect(src).not.toMatch(/Back to goal weight|> Your goals<|\/> (Your goals|Health|Home)<\/Link>/);
  });
  it("no page in src/pages draws a chevron-left back link at all", () => {
    for (const f of ["Food", "HealthGoals", "GoalTracker", "ProfileNutrition", "Profile", "NutritionTracker", "Workout", "Water", "Meditate", "History", "Settings", "Admin", "AdminVideos", "Health", "Terms", "GymPlanner"]) {
      let src = ""; try { src = read(`${f}.jsx`); } catch { continue; }
      expect(src, f).not.toMatch(/<ChevronLeft/);
    }
  });
});
