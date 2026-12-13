// F-757: validation messages wait for a pause in typing (1.2 s), blur or Next; they go away at once.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), getDoc: vi.fn(), query: vi.fn(), where: vi.fn(), orderBy: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("../src/utils/track", () => ({ track: vi.fn() }));
vi.mock("../src/context/ProfileContext", () => ({ useIntake: () => ({ setRecommendedIntake: vi.fn() }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: Onboarding } = await import("../src/components/Onboarding.jsx");
const { NumberTile } = await import("../src/components/GoalParts.jsx");
const { useDebouncedError, ERROR_DELAY_MS } = await import("../src/hooks/useDebouncedError.js");

let root, host;
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; vi.useRealTimers(); });
const btn = (re) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
const wait = (ms) => act(async () => { vi.advanceTimersByTime(ms); });
const age = () => document.querySelectorAll("input")[0];
const msg = () => document.getElementById("onboarding-err-age").textContent;
const why = () => document.body.textContent.includes("Why 13+?");
async function toStep2() {
  await act(async () => { root.render(<MemoryRouter><Onboarding onDone={() => {}} /></MemoryRouter>); });
  await act(async () => { btn(/Stay healthy/).click(); });
}
const type = (v) => act(async () => { setVal(age(), v); });
const next = () => act(async () => { document.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });

describe("F-757 onboarding age", () => {
  it("typing 3 then 4 within the pause never shows an error, border or explainer; Next is enabled at 34", async () => {
    await toStep2();
    await type("3");
    expect(msg()).toBe(""); expect(why()).toBe(false); expect(age().getAttribute("aria-invalid")).toBe("false"); expect(age().className).not.toContain("border-red-500");
    await wait(600);
    await type("34");
    expect(msg()).toBe(""); expect(why()).toBe(false);
    await wait(5000);
    expect(msg()).toBe(""); expect(why()).toBe(false);
    expect(btn(/^Next$/).disabled).toBe(false);
  });
  it("after 1.2 s of rest the error, red border and explainer appear; the message line was there all along (reserved space)", async () => {
    await toStep2();
    await type("3");
    const line = document.getElementById("onboarding-err-age");
    expect(line.getAttribute("aria-live")).toBe("polite");
    await wait(ERROR_DELAY_MS - 50); expect(msg()).toBe("");
    await wait(100);
    expect(msg()).toContain("ages 13 and up"); expect(why()).toBe(true); expect(age().className).toContain("border-red-500"); expect(document.getElementById("onboarding-err-age")).toBe(line);
  });
  it("blur shows it at once; fixing the value hides it at once; high values and the same pause rule", async () => {
    await toStep2();
    await type("3");
    await act(async () => { age().dispatchEvent(new FocusEvent("focusout", { bubbles: true })); age().blur(); });
    await act(async () => { age().dispatchEvent(new Event("blur", { bubbles: true })); });
    await type("3"); // still the same value, judged already by the blur
    await wait(1300);
    expect(msg()).toContain("ages 13 and up");
    await type("34"); expect(msg()).toBe(""); expect(why()).toBe(false); // no delay going away
    await type("130"); expect(msg()).toBe(""); await wait(1300); expect(msg()).toBe("Enter 13–100 years");
  });
  it("Next on an invalid age is blocked and shows the message at once", async () => {
    await toStep2();
    await type("3");
    await next();
    expect(msg()).toContain("ages 13 and up"); expect(why()).toBe(true);
    expect(document.body.textContent).toContain("A bit about you"); // still on this step
  });
  it("the ages that are fine never show anything; the explainer wrapper reserves no height until needed", async () => {
    await toStep2();
    await type("34"); await wait(3000);
    expect(msg()).toBe("");
    expect(document.querySelector("[data-testid=why13-wrap]").className).toMatch(/grid-rows-\[0fr\].*|.*grid-rows-\[0fr\]/);
    expect(document.querySelector("[data-testid=why13-wrap]").className).toContain("motion-reduce:transition-none");
  });
});

describe("F-757 the shared hook and the Goals/Profile number box", () => {
  function Probe({ value, spy }) { const [v, setV] = useState(value); spy.set = setV; const r = useDebouncedError(v === "x" ? "bad" : "", v); spy.flush = r.flush; return <span data-testid="o">{r.error}</span>; }
  it("a value already there is judged at once; typing hides then re-judges after the pause; the timer is cleared on unmount", async () => {
    const spy = {};
    await act(async () => { root.render(<Probe value="x" spy={spy} />); });
    expect(host.textContent).toBe("bad");
    await act(async () => { spy.set("y"); }); expect(host.textContent).toBe("");
    await act(async () => { spy.set("x"); }); expect(host.textContent).toBe("");
    await wait(1250); expect(host.textContent).toBe("bad");
    await act(async () => { spy.set("zz"); });
    expect(vi.getTimerCount()).toBe(1);
    act(() => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
    root = createRoot(host);
  });
  const Tile = () => { const [v, setV] = useState(""); return <NumberTile label="Age" unit="yr" field="age" value={v} onChange={setV} />; };
  it("NumberTile (Goals page, You card): an age of 3 shows its message only after the pause or blur", async () => {
    await act(async () => { root.render(<Tile />); });
    const input = host.querySelector("input");
    await act(async () => { setVal(input, "3"); });
    expect(host.querySelector("[aria-live]")).toBeNull(); expect(input.getAttribute("aria-invalid")).toBe("false");
    await wait(1300);
    expect(host.querySelector("[aria-live]").textContent).toContain("ages 13 and up");
  });
});
