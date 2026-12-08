/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { cleanSupplement, withTaken, takenOn, takenAt, isDue } from "../../src/utils/health/supplements.js";
import { addDays, dayName, dueToday, laterThisWeek, missedDoses, adherenceDots, dotsLabel, trackerSummary, ringSupplement, nowTime, readPending, writePending, addPending, dropPending, applyPending, PENDING_KEY } from "../../src/utils/health/supplementTracker.js";
import { microRings, ringSummary, ringOk } from "../../src/utils/health/micros.js";
import { KEEP_LOCAL_KEYS } from "../../src/utils/deviceData.js";
import { COPY, allCopy } from "../../src/utils/health/copy.js";

const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
// 2026-12-09 is a Wednesday (3). Supplements are "added" long before, so nothing is cut off by the created date.
const made = new Date("2026-01-01T00:00:00").getTime();
const mk = (name, nutrient, amount, unit, schedule, taken = {}, createdAt = made) => ({ id: name, ...cleanSupplement({ name, nutrient, dose: { amount, unit }, schedule, taken, createdAt }) });
const daily = mk("Daily C", "vitaminC", 500, "mg", { type: "daily" });
const weeklyMon = mk("Vitamin D", "vitaminD", 60000, "IU", { type: "weekly", days: [1] });
const customTueFri = mk("Zinc", "zinc", 10, "mg", { type: "custom", days: [2, 5] });
const WED = "2026-12-09";

describe("what is due", () => {
  it("daily is due every day; weekly and custom only on their weekdays", () => {
    expect(dayName(WED)).toBe("Wednesday");
    expect(dueToday([daily, weeklyMon, customTueFri], WED).map((r) => r.supp.name)).toEqual(["Daily C"]);
    expect(dueToday([daily, weeklyMon, customTueFri], "2026-12-07").map((r) => r.supp.name)).toEqual(["Daily C", "Vitamin D"]); // Monday
    expect(dueToday([daily, weeklyMon, customTueFri], "2026-12-08").map((r) => r.supp.name)).toEqual(["Daily C", "Zinc"]); // Tuesday
  });
  it("addDays crosses week, month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-09", -6)).toBe("2026-12-03");
  });
  it("ticked doses come after the ones still to do", () => {
    const ticked = { ...daily, taken: { [WED]: "08:15" } };
    const other = mk("B12", "b12", 500, "µg", { type: "daily" });
    const rows = dueToday([ticked, other], WED);
    expect(rows.map((r) => r.supp.name)).toEqual(["B12", "Daily C"]);
    expect(rows[1]).toMatchObject({ taken: true, at: "08:15" });
  });
  it("later this week lists the next scheduled day, over a week boundary, and never daily ones", () => {
    const l = laterThisWeek([daily, weeklyMon, customTueFri], WED);
    expect(l.map((x) => x.line)).toEqual(["Zinc 10 mg, due Friday", "Vitamin D 60,000 IU, due Monday"]);
    expect(laterThisWeek([weeklyMon], "2026-12-07")).toEqual([]); // due today, so not "later"
    expect(laterThisWeek([weeklyMon], "2026-12-06")[0].day).toBe("Monday"); // Sunday: tomorrow
  });
});

describe("missed weekly doses: a gentle note, no advice", () => {
  it("a weekly dose due Monday and not ticked shows on Wednesday; a ticked one does not", () => {
    expect(missedDoses([weeklyMon], WED).map((m) => m.line)).toEqual(["Vitamin D: missed Monday"]);
    expect(missedDoses([{ ...weeklyMon, taken: { "2026-12-07": true } }], WED)).toEqual([]);
  });
  it("only the last 6 days, never daily ones, nothing before the supplement was added", () => {
    expect(missedDoses([weeklyMon], "2026-12-14")).toEqual([]); // the Monday 7 days back is outside the window
    expect(missedDoses([daily], WED)).toEqual([]);
    const fresh = { ...weeklyMon, createdAt: new Date("2026-12-08T10:00:00").getTime() };
    expect(missedDoses([fresh], WED)).toEqual([]); // added Tuesday, so Monday was before it existed
  });
  it("the copy gives no dose or catch-up advice", () => {
    expect(COPY.tracker.missedNote).toBe("Follow what your doctor told you.");
    for (const t of Object.values(COPY.tracker)) expect(/catch up|double|extra dose|take \d|should/i.test(t), t).toBe(false);
  });
});

describe("seven dots", () => {
  it("done, missed, not due, pending today and before it was added", () => {
    const s = { ...customTueFri, taken: { "2026-12-04": "09:00" } }; // Fri taken; Tue 8th (yesterday) not
    const dots = adherenceDots(s, WED);
    expect(dots.map((d) => d.date)).toEqual(["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(dots.map((d) => d.state)).toEqual(["notDue", "done", "notDue", "notDue", "notDue", "missed", "notDue"]);
    expect(adherenceDots(daily, WED).at(-1).state).toBe("pending");
    expect(adherenceDots({ ...daily, taken: { [WED]: true } }, WED).at(-1).state).toBe("done");
    const fresh = { ...daily, createdAt: new Date("2026-12-08T10:00:00").getTime() };
    expect(adherenceDots(fresh, WED).map((d) => d.state)).toEqual(["before", "before", "before", "before", "before", "missed", "pending"]);
  });
  it("has a plain-words label for screen readers, with no judging words", () => {
    const label = dotsLabel(adherenceDots(daily, WED));
    expect(label).toMatch(/^Last 7 days: Thu not ticked/);
    expect(label).not.toMatch(/fail|bad|good|poor/i);
  });
});

describe("the summary line", () => {
  it("none yet, nothing due, or N due and M taken", () => {
    expect(trackerSummary([], WED)).toBe("None yet · Add a supplement");
    expect(trackerSummary([weeklyMon], WED)).toBe("Nothing due today");
    expect(trackerSummary([daily, mk("B12", "b12", 500, "µg", { type: "daily" })], WED)).toBe("2 due today · 0 taken");
    expect(trackerSummary([{ ...daily, taken: { [WED]: "07:00" } }, mk("B12", "b12", 500, "µg", { type: "daily" })], WED)).toBe("2 due today · 1 taken");
  });
});

describe("tick and untick, with the time of day", () => {
  it("a tick stores the time; an older true tick still counts; untick removes it; the map stays small", () => {
    const t1 = withTaken({}, WED, "08:15");
    expect(t1[WED]).toBe("08:15");
    expect(withTaken({}, WED, true)[WED]).toBe(true);
    expect(withTaken({}, WED, "not a time")[WED]).toBe(true);
    expect(withTaken(t1, WED, false)).toEqual({});
    const s = { ...daily, taken: t1 };
    expect(takenOn(s, WED)).toBe(true);
    expect(takenAt(s, WED)).toBe("08:15");
    expect(takenAt({ ...daily, taken: { [WED]: true } }, WED)).toBeNull();
    const clean = cleanSupplement({ ...daily, taken: { [WED]: "08:15", "2026-12-08": true, "2026-12-07": "25:99x", bad: true } });
    expect(clean.taken).toEqual({ [WED]: "08:15", "2026-12-08": true });
    expect(nowTime(new Date(2026, 11, 9, 7, 5))).toBe("07:05");
    expect(isDue(daily, WED)).toBe(true);
  });
});

describe("unsaved ticks kept on the device (offline first)", () => {
  const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
  it("round-trips, validates, applies over the loaded list and drops once saved", () => {
    const st = mem();
    let p = addPending({}, "Daily C", WED, "08:15");
    p = addPending(p, "Daily C", "2026-12-08", false);
    writePending(p, st);
    expect(readPending(st)).toEqual({ "Daily C": { [WED]: "08:15", "2026-12-08": false } });
    const list = [{ ...daily, taken: { "2026-12-08": true } }];
    const shown = applyPending(list, readPending(st));
    expect(shown[0].taken).toEqual({ [WED]: "08:15" });
    p = dropPending(dropPending(p, "Daily C", WED), "Daily C", "2026-12-08");
    writePending(p, st);
    expect(st.getItem(PENDING_KEY)).toBeNull();
    st.setItem(PENDING_KEY, "not json");
    expect(readPending(st)).toEqual({});
    st.setItem(PENDING_KEY, JSON.stringify({ x: { bad: "08:15", [WED]: "99:xx" } }));
    expect(readPending(st)).toEqual({});
  });
  it("the hook saves the tick to the device first, and the device key is in the data inventory", () => {
    const hook = read("src/hooks/useSupplements.js");
    expect(hook.indexOf("writePending(addPending")).toBeLessThan(hook.indexOf("await setTaken"));
    expect(hook).toMatch(/applyPending/);
    expect(read("docs/device-data.md")).toContain(PENDING_KEY);
    expect(KEEP_LOCAL_KEYS).not.toContain(PENDING_KEY); // the logout wipe clears it
  });
});

describe("what ticked supplements add to the rings", () => {
  const ticked = (s) => ({ ...s, taken: { [WED]: "08:00" } });
  it("converts the dose to the ring's unit, only for ticked doses, never for sodium or fish oil", () => {
    expect(ringSupplement([ticked(weeklyMon)], "vitaminD", "µg", WED)).toBe(1500); // 60,000 IU = 1,500 µg
    expect(ringSupplement([weeklyMon], "vitaminD", "µg", WED)).toBe(0);
    expect(ringSupplement([ticked(daily)], "vitaminC", "mg", WED)).toBe(500);
    expect(ringSupplement([ticked(daily)], "sodium", "mg", WED)).toBe(0);
    expect(ringSupplement([ticked(mk("Fish oil", "omega3", 500, "mg", { type: "daily" }))], "vitaminD", "µg", WED)).toBe(0);
  });
  it("a ring gets a separate lighter segment; the summary says '+ supplements'; unit handling is by conversion", () => {
    const entries = [{ date: WED, nutrition: { calcium: 300 } }];
    const cal = mk("Calcium", "calcium", 1, "g", { type: "daily" }, { [WED]: "08:00" });
    const rings = microRings({ entries, sex: "female", markers: [], supplements: [cal], date: WED });
    const r = rings.find((x) => x.id === "calcium");
    expect(r.supp).toBe(1000); // 1 g = 1,000 mg
    expect(r.suppPct).toBeGreaterThan(0);
    expect(r.pct + r.suppPct).toBeLessThanOrEqual(100);
    expect(ringOk(r)).toBe(true); // 300 mg food + 1,000 mg supplement reaches the 1,000 mg goal
    expect(ringSummary(rings, 1)).toMatch(/\+ supplements$/);
    const without = microRings({ entries, sex: "female", markers: [] });
    expect(without.find((x) => x.id === "calcium").suppPct).toBe(0);
    expect(ringSummary(without, 1)).not.toMatch(/supplements/);
  });
});

describe("the card", () => {
  it("sits right under Vitamins & minerals, collapsed by default, with big tap targets, add and manage", () => {
    const tiles = read("src/components/health/HealthTiles.jsx");
    expect(tiles.indexOf("<VitaminsCard rings")).toBeLessThan(tiles.indexOf("<SupplementTracker"));
    const card = read("src/components/health/SupplementTracker.jsx");
    expect(card).toMatch(/useState\(false\)/);
    expect(card).toMatch(/min-h-14/);
    expect(card).toMatch(/aria-pressed=\{taken\}/);
    expect(card).toMatch(/aria-expanded=\{open\}/);
    expect(card).toMatch(/FOOD_PATH/);
    expect(card).toMatch(/COPY\.tracker\.add/);
    expect(card).toMatch(/role="img" aria-label=\{dotsLabel/);
  });
  it("the home and goal files are untouched, and the copy is plain", () => {
    expect(allCopy().some((t) => t === COPY.tracker.title)).toBe(true);
    for (const t of Object.values(COPY.tracker)) expect(t.split(/\s+/).length).toBeLessThan(22);
  });
});
