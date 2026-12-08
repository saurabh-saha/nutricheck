/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { convertDose, cleanSchedule, isDue, needsTick, takenOn, withTaken, cleanSupplement, averagePerDay, scheduleLabel, supplementLine, forTile, dosesPerWeek, weekdayOf, NEUTRAL_NOTE, IU_PER_UG, NUTRIENTS } from "../../src/utils/health/supplements.js";
import { entriesMissing, applyEstimates, estimateNow, MAX_BATCH } from "../../src/utils/health/estimateNow.js";
import { tilesFor, tileText } from "../../src/utils/health/tiles.js";

// Made-up dates: 2026-12-07 is a Monday, 2026-12-08 a Tuesday.
const MON = "2026-12-07", TUE = "2026-12-08", SUN = "2026-12-13";
const make = (o = {}) => cleanSupplement({ name: "Vit D sachet", nutrient: "vitaminD", dose: { amount: 60000, unit: "IU" }, schedule: { type: "weekly", days: [1] }, ...o });
const entry = (id, nutrition = {}) => ({ id, dish: `1 bowl of food ${id}`, date: MON, meal: "lunch", nutrition: { calories: 100, ...nutrition } });

describe("dose units", () => {
  it("vitamin D: 1 µg = 40 IU, both ways", () => {
    expect(IU_PER_UG).toBe(40);
    expect(convertDose(60000, "IU", "µg", "vitaminD")).toBe(1500);
    expect(convertDose(25, "µg", "IU", "vitaminD")).toBe(1000);
    expect(convertDose(1000, "IU", "IU", "vitaminD")).toBe(1000);
  });
  it("other nutrients: mg and g, µg and mg; units that do not belong are refused", () => {
    expect(convertDose(0.5, "g", "mg", "omega3")).toBe(500);
    expect(convertDose(500, "mg", "g", "calcium")).toBe(0.5);
    expect(convertDose(1, "mg", "µg", "b12")).toBe(1000);
    expect(convertDose(1, "IU", "mg", "iron")).toBeNull();
    expect(convertDose("x", "mg", "g", "iron")).toBeNull();
    expect(convertDose(1, "mg", "g", "nope")).toBeNull();
  });
});

describe("schedules: daily, weekly, chosen days", () => {
  it("daily is due every day, weekly only on its weekday, custom on the chosen days", () => {
    const daily = make({ schedule: { type: "daily" } }), weekly = make(), custom = make({ schedule: { type: "custom", days: [1, 3, 5] } });
    expect(weekdayOf(MON)).toBe(1);
    expect([MON, TUE, SUN].map((d) => isDue(daily, d))).toEqual([true, true, true]);
    expect([MON, TUE, SUN].map((d) => isDue(weekly, d))).toEqual([true, false, false]);
    expect([MON, TUE, "2026-12-09"].map((d) => isDue(custom, d))).toEqual([true, false, true]);
  });
  it("labels and doses per week", () => {
    expect(scheduleLabel({ type: "daily" })).toBe("daily");
    expect(scheduleLabel({ type: "weekly", days: [1] })).toBe("weekly on Mon");
    expect(scheduleLabel({ type: "custom", days: [1, 3, 5] })).toBe("Mon, Wed, Fri");
    expect([{ type: "daily" }, { type: "weekly", days: [1] }, { type: "custom", days: [1, 3, 5] }].map(dosesPerWeek)).toEqual([7, 1, 3]);
  });
  it("a schedule must be complete: weekly needs one day, custom at least one, junk days are dropped", () => {
    expect(cleanSchedule({ type: "weekly", days: [] })).toBeNull();
    expect(cleanSchedule({ type: "weekly", days: [2, 4] })).toEqual({ type: "weekly", days: [2] });
    expect(cleanSchedule({ type: "custom", days: [5, 1, 1, 9, -1, "x"] })).toEqual({ type: "custom", days: [1, 5] });
    expect(cleanSchedule({ type: "monthly" })).toBeNull();
    expect(cleanSchedule(null)).toBeNull();
  });
  it("the average per day is secondary information from the schedule", () => {
    expect(averagePerDay(make())).toBeCloseTo(8571.43, 1); // 60,000 IU once a week
    expect(averagePerDay(make({ schedule: { type: "daily" }, dose: { amount: 1000, unit: "IU" } }))).toBe(1000);
  });
});

describe("taken ticks", () => {
  it("due and not ticked prompts; ticking removes the prompt; unticking brings it back", () => {
    let s = make();
    expect(needsTick(s, MON)).toBe(true);
    expect(needsTick(s, TUE)).toBe(false); // not due
    s = { ...s, taken: withTaken(s.taken, MON, true) };
    expect(takenOn(s, MON)).toBe(true);
    expect(needsTick(s, MON)).toBe(false);
    s = { ...s, taken: withTaken(s.taken, MON, false) };
    expect(needsTick(s, MON)).toBe(true);
  });
  it("keeps only the last days so the document stays small", () => {
    let taken = {};
    for (let i = 1; i <= 150; i++) taken = withTaken(taken, `2026-${String(Math.ceil(i / 28)).padStart(2, "0")}-${String(((i - 1) % 28) + 1).padStart(2, "0")}`, true, 120);
    expect(Object.keys(taken)).toHaveLength(120);
  });
  it("the line says what, how often and whether it was taken, in neutral words", () => {
    const s = make();
    expect(supplementLine(s, MON)).toBe("Vit D sachet 60,000 IU weekly on Mon, due today");
    expect(supplementLine({ ...s, taken: { [MON]: true } }, MON)).toBe("Vit D sachet 60,000 IU weekly on Mon, taken Mon ✓");
    expect(supplementLine(s, TUE)).toBe("Vit D sachet 60,000 IU weekly on Mon");
    expect(NEUTRAL_NOTE).toBe("Follow the dose your doctor or the label gives you.");
  });
});

describe("saving a supplement", () => {
  it("accepts a complete one and refuses junk", () => {
    expect(make()).toMatchObject({ name: "Vit D sachet", nutrient: "vitaminD", dose: { amount: 60000, unit: "IU" } });
    expect(make({ name: "  " })).toBeNull();
    expect(make({ nutrient: "mystery" })).toBeNull();
    expect(make({ dose: { amount: 0, unit: "IU" } })).toBeNull();
    expect(make({ dose: { amount: 5, unit: "mg" } })).toBeNull(); // not a unit for vitamin D
    expect(make({ schedule: { type: "custom", days: [] } })).toBeNull();
    expect(make({ name: "<b>x</b>" }).name).toBe("b x /b");
  });
  it("omega-3 capsules take EPA+DHA mg from the label, with whatever schedule the person sets", () => {
    const o = make({ name: "Fish oil", nutrient: "omega3", dose: { amount: 500, unit: "mg" }, schedule: { type: "custom", days: [2, 4] } });
    expect(o.schedule).toEqual({ type: "custom", days: [2, 4] });
    expect(NUTRIENTS.omega3.label).toMatch(/EPA\+DHA/);
  });
  it("old data without a taken map still loads", () => {
    expect(cleanSupplement({ name: "Iron", nutrient: "iron", dose: { amount: 10, unit: "mg" }, schedule: { type: "daily" } }).taken).toEqual({});
  });
});

describe("tile with food only, supplement only, or both", () => {
  const markers = [{ key: "vitamin_d", name: "Vitamin D", value: 12, low: 30, high: 100, unit: "ng/mL", flag: "low" }];
  const tile = (entries) => tilesFor({ entries, calories: 2000, markers }).find((t) => t.id === "vitaminD");
  it("food only: the food figure; supplement only: food 0 and the supplement apart; both: food figure and the supplement line, never added together", () => {
    const s = make();
    expect(tileText(tile([entry("a", { vitaminD: 4.2 })]))).toBe("4.2 / goal 18.8 µg");
    expect(tileText(tile([]))).toBe("0 / goal 18.8 µg");
    expect(forTile([s], "vitaminD")).toEqual([s]);
    expect(forTile([s], "omega3")).toEqual([]);
    expect(tile([entry("a", { vitaminD: 4.2 })]).value).toBe(4.2); // the 1,500 µg weekly dose is NOT added to the food figure
  });
});

describe("Estimate now", () => {
  it("only entries missing something are asked, and at most one batch", () => {
    const full = entry("f", { sugar: 1, saturatedFat: 1, omega3: 0.1, vitaminD: 0.2, epaDha: 5, iron: 1, calcium: 10, vitaminB12: 1, vitaminC: 1, potassium: 10, sodium: 10, magnesium: 1, zinc: 1 });
    expect(entriesMissing([full, entry("a"), entry("b", { sugar: 2 })]).map((e) => e.id)).toEqual(["a", "b"]);
    expect(entriesMissing([entry("tried", { extrasTried: true })])).toEqual([]); // the AI already tried this one
    expect(entriesMissing([{ dish: "x", nutrition: {} }])).toEqual([]); // an entry with no id cannot be saved, so it is not asked
    expect(entriesMissing(Array.from({ length: 50 }, (_, i) => entry(`x${i}`))).length).toBe(50);
    expect(MAX_BATCH).toBe(20);
  });
  it("fills only what is missing and never overwrites a known value, a real zero included", () => {
    const e = [entry("a", { sugar: 0 }), entry("b")];
    const out = applyEstimates(e, [{ sugar: 9, omega3: 0.4 }, { sugar: 3.14159, vitaminD: "2.5" }]);
    expect(out.find((o) => o.entry.id === "a").nutrition.sugar).toBe(0); // kept: 0 was already known
    expect(out.find((o) => o.entry.id === "a").filled).toEqual(["omega3"]);
    expect(out.find((o) => o.entry.id === "a").nutrition.extrasTried).toBe(true);
    expect(out.find((o) => o.entry.id === "b").nutrition).toMatchObject({ sugar: 3.1, vitaminD: 2.5 });
  });
  it("unusable estimates fill nothing but the entry is marked as tried", () => {
    for (const est of [[{ sugar: "n/a", omega3: -1, vitaminD: 99999 }], [], [null]]) {
      const [r] = applyEstimates([entry("a")], est);
      expect(r.filled).toEqual([]);
      expect(r.nutrition).toEqual({ ...entry("a").nutrition, extrasTried: true });
    }
  });
  it("fish omega-3 is in whole milligrams with its own cap", () => {
    const [r] = applyEstimates([entry("a")], [{ epaDha: 412.6 }]);
    expect(r.nutrition.epaDha).toBe(413);
    expect(applyEstimates([entry("a")], [{ epaDha: 9000 }])[0].filled).toEqual([]);
  });
  it("makes ONE call for the batch, saves each entry that gained something, and returns the new values", async () => {
    const calls = [], saved = [];
    const r = await estimateNow([entry("a"), entry("full", { sugar: 1, saturatedFat: 1, omega3: 0.1, vitaminD: 0.2, epaDha: 5, iron: 1, calcium: 10, vitaminB12: 1, vitaminC: 1, potassium: 10, sodium: 10, magnesium: 1, zinc: 1 }), entry("b")], {
      ask: async (dishes) => { calls.push(dishes); return [{ sugar: 5 }, {}]; },
      save: async (e, nutrition) => saved.push([e.id, nutrition.sugar]),
    });
    expect(calls).toEqual([["1 bowl of food a", "1 bowl of food b"]]);
    expect(saved).toEqual([["a", 5], ["b", undefined]]);
    expect(r).toMatchObject({ asked: 2, filled: 1 });
    expect(r.updated[0]).toMatchObject({ id: "a" });
  });
  it("makes no call when nothing is missing, and a limit error from the AI reaches the caller", async () => {
    let called = false;
    expect(await estimateNow([entry("f", { sugar: 1, saturatedFat: 1, omega3: 0.1, vitaminD: 0.2, epaDha: 5, iron: 1, calcium: 10, vitaminB12: 1, vitaminC: 1, potassium: 10, sodium: 10, magnesium: 1, zinc: 1 })], { ask: async () => { called = true; return []; }, save: async () => {} })).toEqual({ asked: 0, filled: 0, updated: [] });
    expect(called).toBe(false);
    await expect(estimateNow([entry("a")], { ask: async () => { throw new Error("Daily limit of 100 AI lookups reached."); }, save: async () => {} })).rejects.toThrow(/Daily limit/);
  });
});

describe("storage and privacy", () => {
  const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
  it("supplements are owner-only in the rules, deleted with the health data, with no analytics or logging", () => {
    expect(read("firebase/qa-firestore.rules")).toMatch(/healthSupplements\/\{id\}[\s\S]*request\.auth\.uid == uid/);
    expect(read("src/utils/health/store.js")).toMatch(/deleteAllSupplements/);
    for (const f of ["src/utils/health/supplementStore.js", "src/hooks/useSupplements.js", "src/components/health/SupplementSheet.jsx", "src/components/health/MySupplements.jsx", "src/components/health/HealthTiles.jsx"]) {
      expect(read(f), f).not.toMatch(/track\(|console\.|fetch\(/);
      if (f.endsWith("HealthTiles.jsx")) expect(read(f).match(/localStorage\.\w+\(([^,)]+)/g).every((c) => c.includes("OPEN_KEY"))).toBe(true); // only the open/closed choice of the card
      else expect(read(f), f).not.toMatch(/localStorage/);
    }
  });
  it("the sheet carries the neutral note and no dosing advice", () => {
    const src = read("src/components/health/SupplementSheet.jsx");
    expect(src).toMatch(/NEUTRAL_NOTE/);
    expect(src).toMatch(/does not suggest or change any dose/);
  });
});
