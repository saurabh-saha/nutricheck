import { describe, it, expect, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import GoalStatesSheet from "../src/components/GoalStatesSheet.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("F-723 What do these mean?", () => {
  it("opens a sheet with the three states and the thresholds", () => {
    host = document.createElement("div"); document.body.append(host); root = createRoot(host);
    act(() => root.render(<GoalStatesSheet />));
    const link = host.querySelector("button");
    expect(link.textContent).toBe("What do these mean?");
    act(() => link.click());
    const d = document.querySelector('[role="dialog"]');
    expect(d.getAttribute("aria-label")).toBe("What the goal states mean");
    for (const w of ["On track", "Almost", "Slipping", "70% or more", "50% to 69%", "up to 10%", "fewer than a third", "Training"]) expect(d.textContent).toContain(w);
  });
});
