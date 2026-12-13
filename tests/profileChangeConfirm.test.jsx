// F-707 + F-727: weight, height, age and sex are edited as drafts; "Save changes" asks once (combined dialog) when derived numbers change.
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

const key = async (el, k) => act(async () => { el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })); });
const row = () => document.querySelector('[data-testid="save-row"]');

describe("F-727: explicit save on the You card", () => {
  it("editing without leaving the box shows Save changes and Cancel and Not saved yet; nothing is written, no dialog", async () => {
    await mount();
    expect(row()).toBeNull();
    await typeIn(input("Height"), "174");
    expect(row()).not.toBeNull();
    expect(btn(/^Save changes$/)).toBeTruthy(); expect(btn(/^Cancel$/)).toBeTruthy();
    expect(host.querySelector('[data-testid="not-saved"]').textContent).toBe("Not saved yet");
    expect(dialog()).toBeNull(); expect(applied).not.toHaveBeenCalled();
  });
  it("blur neither opens the dialog nor discards the edit", async () => {
    await mount();
    const h = input("Height");
    await typeIn(h, "174"); await blur(h);
    expect(dialog()).toBeNull(); expect(row()).not.toBeNull(); expect(input("Height").value).toBe("174");
  });
  it("Save changes asks ONE combined question for every changed field, with before/after numbers; Apply writes them together", async () => {
    await mount();
    await typeIn(input("Height"), "174");
    await typeIn(input("Weight"), "69");
    await act(async () => { btn(/^male$/i).click(); });
    expect(host.textContent).toContain("Not saved yet");
    await act(async () => { btn(/^Save changes$/).click(); });
    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);
    expect(dialog().textContent).toMatch(/weight 66 to 69 kg, height 165 to 174 cm, sex female to male/);
    expect(dialog().querySelector("table").textContent).toContain("Daily calories");
    expect(applied).not.toHaveBeenCalled();
    await act(async () => { btn(/^Apply change$/).click(); });
    expect(applied).toHaveBeenCalledWith({ weight: 69, height: 174, sex: "male" });
    expect(row()).toBeNull();
  });
  it("Keep current in the dialog writes nothing and keeps the edits", async () => {
    await mount();
    await typeIn(input("Height"), "174");
    await act(async () => { btn(/^Save changes$/).click(); });
    await act(async () => { btn(/^Keep current$/).click(); });
    expect(applied).not.toHaveBeenCalled(); expect(dialog()).toBeNull(); expect(input("Height").value).toBe("174");
  });
  it("no derived change means no dialog: Save changes just saves", async () => {
    await mount();
    await typeIn(input("Weight"), "66.01");
    await act(async () => { btn(/^Save changes$/).click(); });
    // 66.01 vs 66: BMI, water and calories round to the same numbers, so it is saved directly
    expect(dialog()).toBeNull();
    expect(applied).toHaveBeenCalledWith({ weight: 66.01 });
  });
  it("Cancel restores every field and closes the row; so does Esc", async () => {
    await mount();
    await typeIn(input("Height"), "174"); await act(async () => { btn(/^male$/i).click(); });
    await act(async () => { btn(/^Cancel$/).click(); });
    expect(input("Height").value).toBe("165"); expect(row()).toBeNull(); expect(applied).not.toHaveBeenCalled();
    await typeIn(input("Age"), "40");
    await key(input("Age"), "Escape");
    expect(input("Age").value).toBe("34"); expect(row()).toBeNull();
  });
  it("Enter in a number box is Save changes", async () => {
    await mount();
    await typeIn(input("Height"), "174");
    await key(input("Height"), "Enter");
    expect(dialog()).not.toBeNull();
    expect(dialog().textContent).toMatch(/height 165 to 174 cm|height from 165 cm to 174 cm/);
  });
  it("the sex toggle is a pending selection until saved", async () => {
    await mount();
    await act(async () => { btn(/^male$/i).click(); });
    expect(applied).not.toHaveBeenCalled(); expect(btn(/^male$/i).getAttribute("aria-pressed")).toBe("true");
    expect(host.textContent).toContain("Not saved yet");
    await act(async () => { btn(/^Save changes$/).click(); });
    expect(dialog().textContent).toMatch(/Changing female to male raises your estimated daily calorie need by about 166 kcal/);
  });
  it("an implausible value shows the reason and disables Save changes", async () => {
    await mount();
    await typeIn(input("Height"), "90");
    expect(row().textContent).toMatch(/100 to 250 cm/);
    expect(btn(/^Save changes$/).disabled).toBe(true);
    await key(input("Height"), "Enter");
    expect(dialog()).toBeNull(); expect(applied).not.toHaveBeenCalled();
  });
  it("a weight more than 3 kg from the last one asks 'Is this right?'", async () => {
    await mount();
    await typeIn(input("Weight"), "70.5");
    await act(async () => { btn(/^Save changes$/).click(); });
    expect(dialog().textContent).toMatch(/Is this right\? 70.5 kg is 4.5 kg more than your last weigh-in \(66 kg\)/);
  });
  it("leaving with pending edits asks 'Discard changes?'; with none it does not", async () => {
    await mount();
    const a = document.createElement("a"); a.href = "/history"; document.body.append(a);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await act(async () => { a.click(); });
    expect(confirm).not.toHaveBeenCalled();
    await typeIn(input("Height"), "174");
    await act(async () => { a.click(); });
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/^Discard changes\?/));
    a.remove(); confirm.mockRestore();
  });
});
