// F-707: weight, height, age and sex are not applied silently: the Profile page asks first, with before/after numbers.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("react-firebase-hooks/auth", () => ({ useAuthState: () => [null, false] }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../src/components/GuestBanner", () => ({ default: () => null }));
vi.mock("../src/hooks/useHealth", () => ({ useHealth: () => ({ loaded: true, consented: false, reports: [], guidance: { cards: [] } }) }));
const applied = vi.fn();
vi.mock("../src/hooks/useGoals", async () => {
  const React = await import("react");
  const { profileImpact } = await import("../src/utils/profileImpact.js");
  const { bmrOf, recommendedTargets } = await import("../src/utils/goals.js");
  return {
    useGoals: () => {
      const [v, setV] = React.useState({ age: 34, sex: "female", height: 165, weight: 66 });
      const targets = recommendedTargets(Math.round(bmrOf({ ...v, activityLevel: 1.375 }) * 1.375));
      const state = { ...v, activityLevel: 1.375, goalWeight: v.weight, followWeight: true, pace: "steady", targets, custom: false, waterGoal: null };
      return {
        loaded: true, complete: true, targets, bmi: 24, gym: null, dirty: false, saving: false, gw: v.weight, water: 2000,
        ...v, setWeight: () => {}, setHeight: () => {}, setAge: () => {}, setSex: () => {}, weightUpdatedAt: null,
        edit: (fn) => fn, save: vi.fn(),
        impactOf: (patch) => profileImpact(state, patch),
        applyProfile: (patch) => { applied(patch); setV((o) => ({ ...o, ...patch })); },
      };
    },
  };
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: Profile } = await import("../src/pages/Profile.jsx");

let root, host;
beforeEach(() => { applied.mockClear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });
const mount = async () => { await act(async () => { root.render(<MemoryRouter><Profile /></MemoryRouter>); }); };
const btn = (re) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
const dialog = () => document.querySelector('[role="alertdialog"]');
const input = (label) => [...host.querySelectorAll("label")].find((l) => l.textContent.startsWith(label)).querySelector("input");
const typeIn = async (el, value) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value); el.dispatchEvent(new Event("input", { bubbles: true })); });
const blur = async (el) => act(async () => { el.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); el.dispatchEvent(new FocusEvent("blur")); });

describe("F-707: confirm before a profile change", () => {
  it("tapping Male asks first, with before/after numbers, and writes nothing until Apply", async () => {
    await mount();
    await act(async () => { btn(/^male$/i).click(); });
    expect(applied).not.toHaveBeenCalled();
    const d = dialog();
    expect(d).not.toBeNull();
    expect(d.textContent).toMatch(/Changing female to male raises your estimated daily calorie need by about 166 kcal/);
    expect(d.textContent).toContain("used only for calorie and nutrient estimates");
    expect(d.querySelector("table").textContent).toContain("Daily calories");
    expect(d.querySelector("table").textContent).not.toContain("BMI");
    await act(async () => { btn(/^Apply change$/).click(); });
    expect(applied).toHaveBeenCalledWith({ sex: "male" });
    expect(dialog()).toBeNull();
  });
  it("Keep current changes nothing; Esc does the same", async () => {
    await mount();
    await act(async () => { btn(/^male$/i).click(); });
    await act(async () => { btn(/^Keep current$/).click(); });
    expect(applied).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
    await act(async () => { btn(/^male$/i).click(); });
    await act(async () => { dialog().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(applied).not.toHaveBeenCalled();
  });
  it("typing '174' asks nothing per keystroke; it asks once on blur", async () => {
    await mount();
    const h = input("Height");
    await typeIn(h, "1");
    await typeIn(h, "17");
    expect(dialog()).toBeNull();
    await typeIn(h, "174");
    expect(dialog()).toBeNull();
    await blur(h);
    expect(dialog()).not.toBeNull();
    expect(dialog().textContent).toMatch(/height from 165 cm to 174 cm/);
    await blur(h); // a second blur or Enter while it is open does not ask again
    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);
    expect(applied).not.toHaveBeenCalled();
  });
  it("an implausible value shows rose text and cannot be applied", async () => {
    await mount();
    const h = input("Height");
    await typeIn(h, "90");
    await blur(h);
    const d = dialog();
    expect(d.textContent).toMatch(/100 to 250 cm/);
    expect(btn(/^Apply change$/).disabled).toBe(true);
    await act(async () => { btn(/^Keep current$/).click(); });
    expect(applied).not.toHaveBeenCalled();
    expect(input("Height").value).toBe("165"); // the box goes back to the saved value
  });
  it("no derived change means no dialog: it is just applied", async () => {
    await mount();
    const w = input("Weight");
    await typeIn(w, "66.0");
    await blur(w);
    expect(dialog()).toBeNull();
    expect(applied).not.toHaveBeenCalled(); // same number: nothing to do
  });
});
