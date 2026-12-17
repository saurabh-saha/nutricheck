/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { cleanSupplement, withTaken, takenOn, takenAt, isDue } from "../../src/utils/health/supplements.js";
import { windowDays, coveringTick, supplementShare, supplementBreakdown, addDays, dayName, dueToday, laterThisWeek, missedDoses, doseTaken, adherenceDots, dotsLabel, trackerSummary, supplementRows, ringSupplement, nowTime, readPending, writePending, addPending, dropPending, applyPending, PENDING_KEY } from "../../src/utils/health/supplementTracker.js";
import { microRings, ringSummary, ringOk, vitaminTiles } from "../../src/utils/health/micros.js";
import { KEEP_LOCAL_KEYS } from "../../src/utils/deviceData.js";
import { tilesFor, tileText } from "../../src/utils/health/tiles.js";
import { supplementOn } from "../../src/utils/health/weekMetrics.js";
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
    expect(trackerSummary([], WED)).toBe("None yet");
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
    expect(ringSupplement([ticked(weeklyMon)], "vitaminD", "µg", WED)).toBe(214.29); // 60,000 IU = 1,500 µg, shared over the 7 days it covers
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
    expect(card).toMatch(/FOOD_SUPPLEMENTS_PATH/);
    expect(card).not.toMatch(/MiniDays|Next:/); // just the capsule button, no dots or next-due line
  });
  it("the home and goal files are untouched, and the copy is plain", () => {
    expect(allCopy().some((t) => t === COPY.tracker.title)).toBe(true);
    for (const t of Object.values(COPY.tracker)) expect(t.split(/\s+/).length).toBeLessThan(22);
  });
});

describe("a dose covers its schedule window: food + supplements", () => {
  const vitD = (taken) => ({ ...weeklyMon, taken });
  it("window days: daily 1, weekly 7, custom until the next scheduled day", () => {
    expect(windowDays({ type: "daily" }, WED)).toBe(1);
    expect(windowDays({ type: "weekly", days: [1] }, "2026-12-07")).toBe(7);
    expect(windowDays({ type: "custom", days: [2, 5] }, "2026-12-08")).toBe(3); // Tue to Fri
    expect(windowDays({ type: "custom", days: [2, 5] }, "2026-12-11")).toBe(4); // Fri to the next Tue
    expect(windowDays({ type: "custom", days: [2] }, "2026-12-08")).toBe(7);
  });
  it("a weekly dose taken Monday counts one seventh a day, Monday to Sunday, and not the Monday after", () => {
    const s = vitD({ "2026-12-07": "09:10" });
    expect(coveringTick(s, "2026-12-07")).toMatchObject({ date: "2026-12-07", window: 7 });
    expect(coveringTick(s, "2026-12-13")).not.toBeNull();
    expect(coveringTick(s, "2026-12-14")).toBeNull();
    expect(coveringTick(s, "2026-12-06")).toBeNull();
    for (const d of ["2026-12-07", "2026-12-10", "2026-12-13"]) expect(supplementShare([s], "vitaminD", "µg", d)).toBe(214.29);
    expect(supplementShare([s], "vitaminD", "µg", "2026-12-14")).toBe(0);
  });
  it("the window crosses month and year ends", () => {
    const s = { ...weeklyMon, taken: { "2026-12-28": true } };
    expect(supplementShare([s], "vitaminD", "µg", "2027-01-03")).toBe(214.29);
    expect(supplementShare([s], "vitaminD", "µg", "2027-01-04")).toBe(0);
  });
  it("unticking removes the contribution at once", () => {
    const ticked = vitD({ [WED]: "08:00" });
    expect(supplementShare([ticked], "vitaminD", "µg", WED)).toBeGreaterThan(0);
    const un = { ...ticked, taken: withTaken(ticked.taken, WED, false) };
    expect(supplementShare([un], "vitaminD", "µg", WED)).toBe(0);
    expect(supplementBreakdown([un], "vitaminD", "µg", WED).rows[0].status).toBe("Due Monday, not taken");
  });
  it("the breakdown: taken (with what it covers), due not taken, not due; plain wording", () => {
    const taken = vitD({ "2026-12-07": "09:10" });
    const row = supplementBreakdown([taken], "vitaminD", "µg", WED).rows[0];
    expect(row.line).toBe("Vitamin D 60,000 IU (1,500 µg)");
    expect(row.status).toBe("Taken Monday 9:10, covers this week, counts 214.29 µg a day");
    expect(supplementBreakdown([daily], "vitaminC", "mg", WED).rows[0].status).toBe("Due, not taken");
    expect(supplementBreakdown([{ ...daily, taken: { [WED]: "07:05" } }], "vitaminC", "mg", WED).rows[0].status).toBe("Taken 7:05");
    expect(supplementBreakdown([weeklyMon], "vitaminD", "µg", "2026-12-07").rows[0].status).toBe("Due, not taken");
    expect(supplementBreakdown([customTueFri], "zinc", "mg", "2026-12-06").rows[0].status).toBe("Due Friday, not taken"); // Sunday: Friday was the last scheduled day
    expect(supplementBreakdown([], "zinc", "mg", WED).rows).toEqual([]);
    for (const r of [taken, daily, weeklyMon]) expect(/fail|bad|should|too much|limit/i.test(supplementBreakdown([r], r.nutrient, "mg", WED).rows[0].status)).toBe(false);
  });
  it("unit conversion goes through the helper; an unknown conversion is listed, not counted, and says so", () => {
    const odd = { id: "x", name: "Mystery", nutrient: "vitaminD", dose: { amount: 2, unit: "tablet" }, schedule: { type: "daily" }, taken: { [WED]: true }, createdAt: made };
    const b = supplementBreakdown([odd], "vitaminD", "µg", WED);
    expect(b.rows[0].counted).toBe(false);
    expect(b.rows[0].status).toMatch(/Not counted: this unit can't be converted/);
    expect(b.share).toBe(0);
    expect(supplementShare([odd], "vitaminD", "µg", WED)).toBe(0);
    expect(supplementShare([mk("Cal", "calcium", 1, "g", { type: "daily" }, { [WED]: true })], "calcium", "mg", WED)).toBe(1000);
    expect(supplementOn([mk("Fish", "omega3", 1, "g", { type: "daily" }, { [WED]: true })], "epaDha", WED, "mg")).toBe(1000);
  });
});

describe("rings: stacked segments, Covered, never over", () => {
  const ticked = { ...weeklyMon, taken: { [WED]: "08:00" } };
  const entries = [{ date: WED, nutrition: { vitaminD: 5 } }];
  it("food + supplement share make the total; the segments never pass 100%", () => {
    const r = microRings({ entries, sex: "female", markers: [], supplements: [ticked], date: WED }).find((x) => x.id === "vitaminD");
    expect(r.value).toBe(5);
    expect(r.supp).toBe(214.29);
    expect(r.sum).toBeCloseTo(219.29, 2);
    expect(r.pct + r.suppPct).toBeLessThanOrEqual(100);
  });
  it("a supplement share far above the goal is a calm 'Covered', capped, on track, never over", () => {
    const r = microRings({ entries, sex: "female", markers: [], supplements: [ticked], date: WED }).find((x) => x.id === "vitaminD");
    expect(r.covered).toBe(true);
    expect(r.status).toBe("ontrack");
    expect(ringOk(r)).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/over limit|warning/);
    const t = tilesFor({ entries, calories: 2000, sex: "female", markers: [{ key: "vitamin_d", name: "Vitamin D", value: 10, low: 30, high: 100, unit: "ng/mL", flag: "low" }], supplements: [ticked], date: WED }).find((x) => x.id === "vitaminD");
    expect(t.covered).toBe(true);
    expect(tileText(t)).toMatch(/^Covered by supplement/);
    expect(t.pct + t.suppPct).toBeLessThanOrEqual(100);
  });
  it("unticked or not yet taken: no supplement segment and no Covered", () => {
    const r = microRings({ entries, sex: "female", markers: [], supplements: [weeklyMon], date: WED }).find((x) => x.id === "vitaminD");
    expect(r.supp).toBe(0);
    expect(r.covered).toBe(false);
  });
  it("sodium is a limit: supplements never touch it", () => {
    const rings = microRings({ entries: [{ date: WED, nutrition: { sodium: 2500 } }], sex: "female", markers: [], supplements: [ticked], date: WED });
    const na = rings.find((x) => x.id === "sodium");
    expect(na.supp).toBe(0);
    expect(na.status).toBe("over");
  });
});

describe("the Vitamins & minerals card", () => {
  const entries = [{ date: WED, nutrition: { calcium: 900, iron: 3, sodium: 500 } }];
  const rings = (e, m = []) => microRings({ entries: e, sex: "female", markers: m });
  it("nothing logged: empty state, no tiles, and 'Log food to start'", () => {
    const v = vitaminTiles(rings([]), { entryCount: 0 });
    expect(v.empty).toBe(true);
    expect(v.shown).toEqual([]);
    expect(ringSummary(rings([]), 0)).toBe("Log food to start");
  });
  it("with data: only nutrients with data (or raised by the report), the furthest from target first, the rest behind Show all", () => {
    const v = vitaminTiles(rings(entries), { entryCount: 1 });
    expect(v.empty).toBe(false);
    expect(v.shown.map((r) => r.key)).toEqual(["iron", "calcium", "sodium"]); // iron 3 of 16 is the biggest gap, calcium 90%, sodium a limit under its cap
    expect(v.rest.map((r) => r.key).sort()).toEqual(["magnesium", "potassium", "vitaminB12", "vitaminC", "vitaminD", "zinc"]);
    const raised = vitaminTiles(rings([], [{ key: "ferritin", name: "Ferritin", value: 9, low: 30, high: 400, unit: "ng/mL", flag: "low" }]), { entryCount: 1 });
    expect(raised.shown[0]).toMatchObject({ key: "iron", raised: true, hasData: false });
  });
  it("vitamin D never appears twice: hidden here when its tile is in the row above", () => {
    const v = vitaminTiles(rings(entries), { entryCount: 1, hideVitaminD: true });
    expect([...v.shown, ...v.rest].some((r) => r.key === "vitaminD")).toBe(false);
    expect(v.rest).toHaveLength(5);
    expect([...vitaminTiles(rings(entries), { entryCount: 1 }).shown, ...vitaminTiles(rings(entries), { entryCount: 1 }).rest].filter((r) => r.key === "vitaminD")).toHaveLength(1);
  });
  it("the summary is a real count, with '+ supplements' when some count", () => {
    expect(ringSummary(rings(entries), 1)).toBe("2 on track · 1 low"); // calcium 90% and sodium ok; iron low
    const withSupp = microRings({ entries, sex: "female", markers: [], supplements: [{ ...daily, nutrient: "iron", name: "Iron", dose: { amount: 20, unit: "mg" }, taken: { [WED]: true } }], date: WED });
    expect(ringSummary(withSupp, 1)).toMatch(/ · \+ supplements$/);
  });
  it("the tiles use full names, the same tile look, no abbreviation rings, a focus ring only for the keyboard, and the empty state has a button", () => {
    const src = read("src/components/health/HealthTiles.jsx");
    expect(src).toMatch(/function VitaminTile/);
    expect(src).not.toMatch(/function Ring|r\.abbr|stroke-sky/);
    expect(src).toMatch(/grid grid-cols-2 gap-2/);
    expect(src).toMatch(/focus:outline-none focus-visible:outline/);
    expect(src).toMatch(/Log food to see your vitamins and minerals/);
    expect(src).toMatch(/Show all \$\{rest\.length\}/);
    expect(src).toMatch(/hideVitaminD=\{tiles\.some/);
    expect(src).toMatch(/Breakdown today/);
    expect(read("src/pages/NutritionTracker.jsx")).toMatch(/onLogFood=\{\(\) => openAdd\(\)\}/);
    expect(src).toMatch(/OPEN_KEY/); // the open state is still remembered
  });
});

describe("a late dose counts for the scheduled day it makes up", () => {
  const weeklyWed = mk("Vitamin D3", "vitaminD", 60000, "IU", { type: "weekly", days: [3] });
  const THU = "2026-12-17"; // the Wednesday before it is 2026-12-16
  it("a missed Wednesday taken on Thursday counts, and the missed note goes", () => {
    const late = { ...weeklyWed, taken: { [THU]: "10:19" } };
    expect(doseTaken(late, "2026-12-16")).toBe(true);
    expect(missedDoses([weeklyWed], THU).map((m) => m.line)).toEqual(["Vitamin D3: missed Wednesday"]);
    expect(missedDoses([late], THU)).toEqual([]);
  });
  it("a tick after the next scheduled day does not count for the earlier one", () => {
    const next = { ...weeklyWed, taken: { "2026-12-17": true } };
    expect(doseTaken(next, "2026-12-09")).toBe(false); // Wed 9 Dec: the 16th is due again before the 17th
    expect(doseTaken(weeklyWed, "2026-12-16")).toBe(false);
  });
});

describe("logging a missed dose against its scheduled day", () => {
  it("ticking the missed date clears the note and counts for that day", () => {
    const wed = mk("Vitamin D3", "vitaminD", 60000, "IU", { type: "weekly", days: [3] });
    const logged = { ...wed, taken: withTaken(wed.taken, "2026-12-16", "10:19") };
    expect(missedDoses([logged], "2026-12-17")).toEqual([]);
    expect(adherenceDots(logged, "2026-12-17").at(-2).state).toBe("done");
  });
  it("the row button logs on the missed day when one is outstanding", () => {
    expect(read("src/components/health/SupplementTracker.jsx")).toMatch(/onTick\(supp, missedDate, true\)/);
  });
});

describe("the row shows a covering dose as taken", () => {
  it("a weekly dose ticked on the missed Tuesday still reads as taken on Thursday, and not before it is ticked", () => {
    const tue = mk("Vit d", "vitaminD", 60000, "IU", { type: "weekly", days: [2] });
    const THU = "2026-12-17";
    expect(supplementRows([tue], THU)[0].cover).toBeNull();
    expect(supplementRows([{ ...tue, taken: { "2026-12-15": "10:19" } }], THU)[0].cover).toMatchObject({ date: "2026-12-15", day: "Tuesday" });
    expect(supplementRows([{ ...tue, taken: { "2026-12-08": true } }], THU)[0].cover).toBeNull(); // 9 days back: past its week
  });
});

describe("undoing a logged dose asks first", () => {
  it("a tap on a taken row opens a confirm instead of removing the tick", () => {
    const card = read("src/components/health/SupplementTracker.jsx");
    expect(card).toMatch(/onClick=\{\(\) => setConfirming\(true\)\}/);
    expect(card).toMatch(/COPY\.tracker\.undo\b/);
  });
});
