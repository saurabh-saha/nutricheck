/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { NUTRIENT_ICONS, TRACKED_NUTRIENTS, nutrientIcon } from "../../src/utils/health/nutrientIcons.js";
import { MORE_KEYS } from "../../src/utils/health/weekMetrics.js";
import { MICROS } from "../../src/utils/health/targets.js";
import { cleanSupplement, supplementLine, titleName } from "../../src/utils/health/supplements.js";

const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");

describe("one icon per tracked nutrient", () => {
  it("every tracked nutrient, every vitamin and mineral and every chart nutrient has an icon and a tone", () => {
    for (const k of [...TRACKED_NUTRIENTS, ...MICROS.map((m) => m.key), ...MORE_KEYS]) {
      const n = nutrientIcon(k);
      expect(n, k).toBeTruthy();
      expect(n.icon, k).toBeTruthy();
      expect(n.tone, k).toMatch(/^bg-\w+-\d+ text-\w+-\d+ dark:bg-/);
    }
    expect(nutrientIcon("calories")).toBeNull(); // calories, protein, carbs, fat and fibre keep their own bars
    expect(Object.keys(NUTRIENT_ICONS)).toEqual(expect.arrayContaining(["sugar", "saturatedFat", "omega3", "vitaminD", "iron", "calcium", "vitaminB12", "vitaminC", "potassium", "sodium", "magnesium", "zinc"]));
  });
  it("the icons are different enough to tell apart (no two nutrients share both icon and tone, except omega-3 and its fish kind)", () => {
    const seen = new Map();
    for (const [k, v] of Object.entries(NUTRIENT_ICONS)) {
      const id = `${v.icon.displayName || v.icon.name}|${v.tone}`;
      if (seen.has(id)) expect([seen.get(id), k].sort()).toEqual(["epaDha", "omega3"]);
      seen.set(id, k);
    }
  });
});

describe("where the icons show", () => {
  it("tiles, vitamin tiles, sheet title, chart menu, Goals rows and Goal tracker nutrient cards", () => {
    const tiles = read("src/components/health/HealthTiles.jsx");
    expect((tiles.match(/<NutrientBadge/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(read("src/components/WeekChart.jsx")).toMatch(/<NutrientBadge k=\{k\}/);
    expect(read("src/components/GoalParts.jsx")).toMatch(/iconKey && <NutrientBadge/);
    expect(read("src/components/health/NutrientTargets.jsx")).toMatch(/iconKey=\{id\}/);
    expect(read("src/components/GoalTrackerView.jsx")).toMatch(/g\.area === "nutrition" && <NutrientBadge/);
    expect(read("src/components/health/NutrientBadge.jsx")).toMatch(/aria-hidden="true"/); // the name is always next to it
  });
  it("the tile header is icon, wrapping name and the robot at the right edge; (limit)/(goal) is for screen readers only", () => {
    const tiles = read("src/components/health/HealthTiles.jsx");
    expect(tiles).toMatch(/min-w-0 flex-1 break-words leading-tight/);
    expect(tiles).toMatch(/sr-only"> \(\{t\.kind\}\)/);
    expect(tiles).not.toMatch(/font-normal text-gray-500 dark:text-gray-400">\(\{t\.kind\}\)/); // no visible tag crowding the name
  });
  it("no line is cut off with an ellipsis: the fish and supplement lines wrap to at most two lines, with a short value", () => {
    const tiles = read("src/components/health/HealthTiles.jsx");
    expect(tiles).toMatch(/line-clamp-2 break-words[^"]*">Fish omega-3: \{Math\.round\(t\.epa\.value\)\} mg/);
    expect(tiles).toMatch(/line-clamp-2 break-words[^"]*">Supplement: /);
    expect(tiles).not.toMatch(/truncate[^"]*">(Fish|Supplement)/);
  });
});

describe("names typed by the person are capitalised for display", () => {
  const s = cleanSupplement({ name: "  vitamin d ", nutrient: "vitaminD", dose: { amount: 60000, unit: "IU" }, schedule: { type: "weekly", days: [1] }, createdAt: 1 });
  it("titleName trims and capitalises; the line uses the typed name", () => {
    expect(titleName("  vitamin   d ")).toBe("Vitamin d");
    expect(supplementLine(s, "2026-12-07")).toBe("Vitamin d 60,000 IU weekly on Mon, due today");
  });
});
