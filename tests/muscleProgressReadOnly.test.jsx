// F-705: the "This week" body-part rows are a read-only progress display.
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import MuscleProgress from "../src/components/MuscleProgress.jsx";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const plan = { days: { chest: 2, back: 2 }, weeklySets: { chest: 10, back: 8 } };
const week = { chest: { days: 1, sets: 4, volume: 400 }, back: { days: 0, sets: 0, volume: 0 } };
const volumes = { chest: 1370, back: 900 };
let root, host;
afterEach(() => { act(() => root?.unmount()); host?.remove(); });
const mount = async () => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); await act(async () => { root.render(<MuscleProgress plan={plan} week={week} volumes={volumes} weekLabel="Week 2 of 4" hint="Sets and weight done this week against the plan" />); }); };

describe("F-705: This week rows are not interactive", () => {
  it("has no buttons, links, tab stops, aria-pressed or chevrons", async () => {
    await mount();
    expect(host.querySelectorAll("button, a, [role=button], [tabindex], [aria-pressed], svg")).toHaveLength(0);
    expect(host.querySelectorAll("li")).toHaveLength(2);
    for (const li of host.querySelectorAll("li")) expect(li.className).toMatch(/cursor-default/), expect(li.className).not.toMatch(/hover:|active:/);
  });
  it("says what it is and keeps the numbers and the screen-reader text", async () => {
    await mount();
    expect(host.textContent).toContain("Sets and weight done this week against the plan");
    expect(host.textContent).not.toContain("Tap a body part");
    expect(host.textContent).toContain("behind");
    const sr = [...host.querySelectorAll(".sr-only")].map((e) => e.textContent);
    expect(sr[0]).toBe("Chest, 4 of 10 sets, 400 of 1,370 kg");
    expect(sr[1]).toBe("Back, 0 of 8 sets, 0 of 900 kg");
    expect(host.textContent).toContain("4/10 sets");
  });
});
