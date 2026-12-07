/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import AreaMeta from "../../src/components/AreaMeta.jsx";
import { effectiveTargets } from "../../src/utils/health/targets.js";
import { tilesFor } from "../../src/utils/health/tiles.js";

const html = (props) => renderToStaticMarkup(<MemoryRouter><AreaMeta historyTo="/h" goalTo="/g" {...props} /></MemoryRouter>);

describe("the top pill row stays on one line", () => {
  it("never wraps: no wrap class, a non-wrapping flex line, scrolls sideways if it must, pills do not shrink", () => {
    const out = html({ streak: 0, foodTo: "/profile/nutrition?tab=food" });
    expect(out).not.toMatch(/flex-wrap|flex-wrap-reverse/);
    expect(out).toMatch(/flex-nowrap/);
    expect(out).toMatch(/overflow-x-auto/);
    expect(out).toMatch(/scrollbar-width:none/);
    expect((out.match(/shrink-0/g) || []).length).toBeGreaterThanOrEqual(3); // streak + History + Goal (+ Food)
    expect((out.match(/whitespace-nowrap/g) || []).length).toBe(3); // History, Goal, Food
  });
  it("with no streak the badge is just a flame (no words); with a streak it is the flame and the number", () => {
    const none = html({ streak: 0 });
    expect(none).not.toMatch(/No streak yet</);
    expect(none).toMatch(/aria-label="No streak yet"/);
    const some = html({ streak: 12 });
    expect(some).toMatch(/12d/);
    expect(some).not.toMatch(/streak</);
  });
  it("keeps History and Goal, adds Food only when asked, hides the streak while loading", () => {
    expect(html({ streak: null })).not.toMatch(/Flame|lucide-flame|aria-label="No streak/);
    expect(html({ streak: 3 })).not.toMatch(/Food</);
    expect(html({ streak: 3, foodTo: "/x" })).toMatch(/Food</);
    expect(html({ streak: 3, foodTo: "/x" })).not.toMatch(/Health</);
    expect(html({ streak: 3 })).toMatch(/History</);
    expect(html({ streak: 3 })).toMatch(/Goal</);
  });
});

describe("Goals and Nutrition read the same targets", () => {
  const intake = { calories: 2000, protein: 60, carbs: 250, fat: 70, fiber: 23 };
  const markers = [{ key: "total_cholesterol", name: "Total cholesterol", value: 240, low: null, high: 200, unit: "mg/dL", flag: "high" }];
  it("the fibre, sugar, saturated fat and omega-3 Goals names equal the numbers the Nutrition tiles use", () => {
    const g = effectiveTargets({ intake, sex: "female", markers });
    const tiles = tilesFor({ entries: [], calories: intake.calories, sex: "female", markers });
    const t = (id) => tiles.find((x) => x.id === id).target;
    expect(g.fiber).toBe(28); // 23 + 5 because cholesterol is high
    expect(g.sugar).toBe(t("sugar"));
    expect(g.saturatedFat).toBe(t("saturatedFat"));
    expect(g.omega3).toBe(t("omega3"));
  });
  it("Fibre is shown once on Goals: the slider note, not a second card, and the vitamin and mineral targets sit in the Daily targets card; sat fat and omega-3 once in the limits block", () => {
    const goals = readFileSync(`${process.cwd()}/src/pages/ProfileNutrition.jsx`, "utf8");
    const card = readFileSync(`${process.cwd()}/src/components/health/MicroTargets.jsx`, "utf8");
    expect(goals).toMatch(/Effective target/);
    expect(goals).toMatch(/effectiveTargets/);
    expect(card).not.toMatch(/Fibre|fiber|Sugar|Saturated|Omega/);
    expect(goals.indexOf("Limits and goals ·")).toBeLessThan(goals.indexOf("<MicroTargets")); // calories, protein, fat, carbs, fibre, then the limits, then vitamins and minerals
    expect(card).toMatch(/Amounts are estimated from your foods/);
    expect(card).not.toMatch(/don.t track/);
    expect((goals.match(/Limits and goals ·/g) || []).length).toBe(1);
  });
});
