import { describe, it, expect, beforeEach } from "vitest";
import { readHides, writeHides, hideAlert, hideFix, showAll, applyHides, fixId, HIDES_KEY } from "../src/utils/missHides.js";

const DAY = 86400000;
const NOW = 1_800_000_000_000;
const misses = [{ key: "fiber", kind: "low" }, { key: "protein", kind: "low" }];
const fixes = [
  { name: "Sprouts chaat", meal: "snack" },
  { name: "Moong dal chilla", meal: "breakfast" },
  { name: "Roasted chana", meal: "snack" },
];

beforeEach(() => localStorage.clear());

describe("F-700 hide logic", () => {
  it("nothing hidden changes nothing", () => {
    const v = applyHides(misses, fixes, showAll(), NOW);
    expect(v.misses).toHaveLength(2); expect(v.fixes).toHaveLength(3); expect(v.hiddenCount).toBe(0);
  });
  it("a suggestion is hidden for 7 days, per food + meal, and the same food at another meal stays", () => {
    const h = hideFix(showAll(), fixes[0], NOW);
    expect(h.fixes[fixId(fixes[0])]).toBe(NOW + 7 * DAY);
    const v = applyHides(misses, [...fixes, { name: "sprouts chaat ", meal: "lunch" }], h, NOW + 6 * DAY);
    expect(v.fixes.map((f) => f.name + f.meal)).toEqual(["Moong dal chillabreakfast", "Roasted chanasnack", "sprouts chaat lunch"]);
    expect(v.hiddenCount).toBe(1);
    expect(applyHides(misses, fixes, h, NOW + 7 * DAY + 1).fixes).toHaveLength(3);
  });
  it("an alert is hidden for 3 days, only that nutrient; the other alert stays", () => {
    const h = hideAlert(showAll(), "fiber", NOW);
    expect(h.alerts.fiber).toBe(NOW + 3 * DAY);
    const v = applyHides(misses, fixes, h, NOW + 2 * DAY);
    expect(v.misses.map((m) => m.key)).toEqual(["protein"]);
    expect(v.hiddenCount).toBe(1);
    expect(applyHides(misses, fixes, h, NOW + 3 * DAY + 1).misses).toHaveLength(2);
  });
  it("fixes tagged with a nutrient go with their alert; untagged ones stay while any alert shows", () => {
    const tagged = [{ name: "A", meal: "snack", key: "fiber" }, { name: "B", meal: "snack", key: "protein" }, { name: "C", meal: "snack" }];
    const v = applyHides(misses, tagged, hideAlert(showAll(), "fiber", NOW), NOW);
    expect(v.fixes.map((f) => f.name)).toEqual(["B", "C"]);
  });
  it("everything hidden leaves nothing to show (the card disappears)", () => {
    const h = hideAlert(hideAlert(showAll(), "fiber", NOW), "protein", NOW);
    const v = applyHides(misses, fixes, h, NOW);
    expect(v.misses).toHaveLength(0); expect(v.fixes).toHaveLength(0); expect(v.hiddenCount).toBe(2);
  });
  it("storage: expired entries are ignored and cleaned, show again restores, bad JSON is harmless", () => {
    writeHides(hideFix(hideAlert(showAll(), "fiber", NOW), fixes[0], NOW), NOW);
    expect(Object.keys(readHides(NOW + DAY).alerts)).toEqual(["fiber"]);
    expect(Object.keys(readHides(NOW + 4 * DAY).alerts)).toEqual([]);
    expect(Object.keys(readHides(NOW + 4 * DAY).fixes)).toHaveLength(1);
    writeHides(readHides(NOW + 8 * DAY), NOW + 8 * DAY);
    expect(localStorage.getItem(HIDES_KEY)).toBeNull();
    writeHides(hideAlert(showAll(), "fiber", NOW), NOW);
    writeHides(showAll(), NOW);
    expect(readHides(NOW)).toEqual({ alerts: {}, fixes: {} });
    localStorage.setItem(HIDES_KEY, "{oops");
    expect(readHides(NOW)).toEqual({ alerts: {}, fixes: {} });
  });
});
