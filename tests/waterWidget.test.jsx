// F-749: the Hydration tile caption says the amount still to drink in litres, never a bare glass count.
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { fmtWaterLeft } from "../src/utils/waterMath.js";

const st = { ml: 2000, goal: 2500, set: true };
vi.mock("../src/hooks/useWater", () => ({ useWater: () => ({ ml: st.ml, goal: st.goal, loaded: true }) }));
vi.mock("../src/hooks/useGoalsSet", () => ({ useGoalsSet: () => ({ loaded: true, set: st.set }) }));
vi.mock("../src/utils/nutritionTracker", () => ({ getTodayDate: () => "2026-12-13" }));
const { default: WaterWidget } = await import("../src/widgets/WaterWidget.jsx");
const text = () => renderToStaticMarkup(<MemoryRouter><WaterWidget /></MemoryRouter>).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

describe("F-749 Hydration tile caption", () => {
  it("2 L of 2.5 L: 'of 2.5 L · 0.5 L to go' (an amount in the tile's unit, not 2 glasses)", () => {
    Object.assign(st, { ml: 2000, goal: 2500, set: true });
    expect(text()).toContain("of 2.5 L · 0.5 L to go");
    expect(text()).not.toMatch(/\b2 to go/);
  });
  it("nothing drunk, odd amounts and no float noise", () => {
    Object.assign(st, { ml: 0, goal: 2500 }); expect(text()).toContain("of 2.5 L · 2.5 L to go");
    Object.assign(st, { ml: 1750 }); expect(text()).toContain("of 2.5 L · 0.75 L to go");
    Object.assign(st, { ml: 2200 }); expect(text()).toContain("0.3 L to go"); expect(text()).not.toMatch(/0\.30+\d/);
    Object.assign(st, { ml: 2475 }); expect(text()).toContain("25 ml to go");
    Object.assign(st, { ml: 1000, goal: 3000 }); expect(text()).toContain("2 L to go");
  });
  it("goal reached and the default goal captions are unchanged", () => {
    Object.assign(st, { ml: 2500, goal: 2500, set: true }); expect(text()).toContain("Goal of 2.5 L reached");
    Object.assign(st, { ml: 3000 }); expect(text()).toContain("Goal of 2.5 L reached");
    Object.assign(st, { ml: 500, goal: 2500, set: false }); expect(text()).toContain("Default 2.5 L · set yours");
  });
  it("fmtWaterLeft: litres from 100 ml, ml below, never negative", () => {
    expect([500, 250, 1250, 100, 99, 0, -5, 2500, 300].map(fmtWaterLeft)).toEqual(["0.5 L", "0.25 L", "1.25 L", "0.1 L", "99 ml", "0 ml", "0 ml", "2.5 L", "0.3 L"]);
  });
});
