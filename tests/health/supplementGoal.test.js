/* global process */
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { cleanSupplement, withTaken } from "../../src/utils/health/supplements.js";
import { supplementRows, nextDue, titleName, dueCount, adherence, applyPending } from "../../src/utils/health/supplementTracker.js";
import { supplementCard, supplementDueCard, buildGoalTracker, planDeck, markSeen, snoozeGoal, hiddenUntil, signature } from "../../src/utils/goalTracker.js";
import { setSupplementCache, getSupplementCache, clearSupplementCache, onSupplementCache, isFresh } from "../../src/utils/health/supplementCache.js";
import { supplementEmailsEnabled, dueForEmail, buildSupplementEmail, runSupplementReminders, dailyCap } from "../../netlify/lib/supplementReminders.mjs";
import { COPY } from "../../src/utils/health/copy.js";

const read = (f) => readFileSync(`${process.cwd()}/${f}`, "utf8");
const WED = "2026-12-09"; // a Wednesday
const TODAY = new Date(2026, 11, 9, 12, 0, 0);
const made = new Date("2026-01-01T00:00:00").getTime();
const mk = (name, schedule, taken = {}, extra = {}) => ({ id: name, ...cleanSupplement({ name, nutrient: "vitaminD", dose: { amount: 1000, unit: "IU" }, schedule, taken, createdAt: made, ...extra }) });
const daily = (taken) => mk("vitamin d", { type: "daily" }, taken);
const weeklyTue = (taken) => mk("Omega", { type: "weekly", days: [2] }, taken);

describe("rows: every supplement, loggable any time", () => {
  it("lists all supplements, due-and-not-taken first, names trimmed and capitalised", () => {
    const rows = supplementRows([weeklyTue(), { ...daily(), taken: { [WED]: "08:00" } }, mk("  zinc   plus ", { type: "daily" })], WED);
    expect(rows.map((r) => r.name)).toEqual(["Zinc plus", "Vitamin d", "Omega"]);
    expect(titleName("  vit  d ")).toBe("Vit d");
    expect(titleName("")).toBe("");
  });
  it("an off-schedule dose is recorded with its time and marked unscheduled; undoing removes it", () => {
    const w = weeklyTue(); // not due on Wednesday
    expect(supplementRows([w], WED)[0]).toMatchObject({ due: false, taken: false, next: "Next: Tuesday", unscheduled: false });
    const logged = { ...w, taken: withTaken(w.taken, WED, "09:30") };
    const row = supplementRows([logged], WED)[0];
    expect(row).toMatchObject({ taken: true, at: "09:30", unscheduled: true });
    const undone = { ...logged, taken: withTaken(logged.taken, WED, false) };
    expect(supplementRows([undone], WED)[0]).toMatchObject({ taken: false, unscheduled: false });
  });
  it("next due is plain: Due today, Next: tomorrow, Next: Tuesday; nothing duplicated", () => {
    expect(supplementRows([daily()], WED)[0].next).toBe("Due today");
    expect(supplementRows([{ ...daily(), taken: { [WED]: true } }], WED)[0].next).toBe("Next: tomorrow");
    expect(nextDue(weeklyTue(), WED)).toMatchObject({ day: "Tuesday", date: "2026-12-15" });
  });
  it("the card source: Take now on every row, Log a dose sheet for many, no add form here, Edit and History links, one empty-state button", () => {
    const card = read("src/components/health/SupplementTracker.jsx");
    expect(card).toMatch(/COPY\.tracker\.takeNow/);
    expect(card).toMatch(/const MANY = 4/);
    expect(card).toMatch(/function LogSheet/);
    expect(card).not.toMatch(/onAdd|Add supplement|SupplementSheet/);
    expect(card).toMatch(/historyPath\("supplements", date\)/);
    expect(card).toMatch(/FOOD_SUPPLEMENTS_PATH/);
    expect(card).toMatch(/COPY\.tracker\.edit/);
    expect(card).toMatch(/COPY\.tracker\.setUp/);
    expect(card).not.toMatch(/Dots: taken|legend|Nothing due today|Later this week|Manage/);
    const tiles = read("src/components/health/HealthTiles.jsx");
    expect(tiles).not.toMatch(/SupplementSheet|setForm|onAddSupp|onEditSupp|onRemoveSupp/); // adding, editing and deleting live on the Food page only
    expect(tiles).toMatch(/FOOD_SUPPLEMENTS_PATH/);
    const sheet = read("src/components/health/SupplementSheet.jsx");
    expect(sheet).toMatch(/Time of day/);
    expect(sheet).toMatch(/Email me on due days/);
    expect(sheet).toMatch(/IU_PER_UG/);
    expect(read("src/components/health/MySupplements.jsx")).toMatch(/<SupplementSheet/); // the add form is kept, on the Food page
  });
  it("the data keeps an optional time and the email opt-in, off by default", () => {
    expect(mk("A", { type: "daily" }).emailReminder).toBe(false);
    expect(mk("A", { type: "daily" }, {}, { emailReminder: true }).emailReminder).toBe(true);
    expect(mk("A", { type: "daily" }, {}, { emailReminder: "yes" }).emailReminder).toBe(false);
    expect(mk("A", { type: "daily" }, {}, { time: "08:30" }).time).toBe("08:30");
    expect(mk("A", { type: "daily" }, {}, { time: "25:99" }).time).toBeUndefined();
  });
});

describe("the due-today nudge on Home", () => {
  it("a supplement due today and not ticked is a card with a Taken button; it goes away once ticked; nothing due is no card", () => {
    const c = supplementDueCard([daily()], TODAY);
    expect(c).toMatchObject({ id: `supp-due-${WED}`, chip: "Due today", persist: true, sentence: "Vitamin d is due today, tap to log it", action: { kind: "take", ids: ["vitamin d"], label: "Taken" } });
    expect(supplementDueCard([{ ...daily(), taken: { [WED]: "07:00" } }], TODAY)).toBeNull();
    expect(supplementDueCard([weeklyTue()], TODAY)).toBeNull(); // not due on Wednesday
    expect(supplementDueCard([], TODAY)).toBeNull();
    const many = supplementDueCard([daily(), mk("B12", { type: "daily" })], TODAY);
    expect(many.sentence).toBe("2 supplements are due today, tap to log them");
    expect(many.action.label).toBe("All taken");
  });
  it("it stays in the deck when seen (until done or snoozed), unlike other cards, and Not now snoozes it", () => {
    const { goals } = buildGoalTracker({ today: TODAY, supplements: [daily()] });
    const due = goals.find((g) => g.id === `supp-due-${WED}`);
    expect(due).toBeTruthy();
    const now = Date.now();
    const seen = markSeen({}, due, now);
    expect(hiddenUntil(due, seen)).toBe(0);
    expect(planDeck(goals, seen, now + 1000).ids).toContain(due.id);
    const snoozed = snoozeGoal(seen, due, now);
    expect(hiddenUntil(due, snoozed)).toBeGreaterThan(now);
    expect(planDeck(goals, snoozed, now + 1000).ids).not.toContain(due.id);
    expect(signature(due)).toMatch(/^notStarted:/);
  });
  it("the card view has a Taken button that calls onTake, and the widget and page wire it to the supplement hook", () => {
    const view = read("src/components/GoalTrackerView.jsx");
    expect(view).toMatch(/g\.action\?\.kind === "take"/);
    expect(view).toMatch(/onTake\?\.\(g\)/);
    expect(view).toMatch(/g\.chip \|\| STATE_LABEL/);
    expect(read("src/widgets/GoalTrackerWidget.jsx")).toMatch(/takeDoses\(sup, g\)/);
    expect(read("src/pages/GoalTracker.jsx")).toMatch(/takeDoses\(sup, g\)/);
    expect(read("src/hooks/useGoalTracker.js")).toMatch(/supplements: sup\.loaded/);
  });
});

describe("the Nutrition tab dot", () => {
  it("counts due and not ticked, with unsaved ticks applied; the cache is in memory and notifies", () => {
    expect(dueCount([daily(), weeklyTue()], WED)).toBe(1);
    expect(dueCount(applyPending([daily()], { "vitamin d": { [WED]: "08:00" } }), WED)).toBe(0);
    const seen = vi.fn();
    const off = onSupplementCache(seen);
    setSupplementCache([daily()]);
    expect(seen).toHaveBeenCalledOnce();
    expect(getSupplementCache()).toHaveLength(1);
    expect(isFresh()).toBe(true);
    expect(isFresh(Date.now() + 6 * 60 * 1000)).toBe(false);
    clearSupplementCache(); off();
    expect(getSupplementCache()).toBeNull();
    expect(read("src/components/BottomNav.jsx")).toMatch(/supplement-due-dot/);
    expect(read("src/utils/health/supplementCache.js")).not.toMatch(/localStorage|sessionStorage/);
  });
});

describe("adherence maths and the Supplements goal", () => {
  const ticks = (dates) => Object.fromEntries(dates.map((d) => [d, "08:00"]));
  const addDays = (d, n) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const every = (from, to, step = 1) => { const out = []; for (let d = from; d <= to; d = addDays(d, step)) out.push(d); return out; };
  it("four 7-day blocks ending today: a block is done when every scheduled dose in it was ticked on its day; today is not judged until ticked", () => {
    const all = daily(ticks(every(addDays(WED, -27), addDays(WED, -1))));
    const a = adherence(all, WED);
    expect(a.weeks.map((w) => w.done)).toEqual([true, true, true, true]);
    expect(a).toMatchObject({ doneWeeks: 4, countedWeeks: 4, scheduled: 27, taken: 27 }); // today (untaken) is not counted
    const missed = daily(ticks(every(addDays(WED, -27), addDays(WED, -1)).filter((d) => d !== addDays(WED, -10))));
    expect(adherence(missed, WED).doneWeeks).toBe(3);
    expect(adherence({ ...all, taken: { ...all.taken, [WED]: true } }, WED).scheduled).toBe(28); // ticked today counts
  });
  it("weekly: one dose per block; a dose ticked on the wrong day does not count; nothing before it was added", () => {
    const tueDates = every("2026-11-17", "2026-12-08", 7); // four Tuesdays
    expect(adherence(weeklyTue(ticks(tueDates)), WED)).toMatchObject({ doneWeeks: 4, countedWeeks: 4 });
    expect(adherence(weeklyTue(ticks(tueDates.map((d) => addDays(d, 1)))), WED).doneWeeks).toBe(0);
    const fresh = { ...daily(), createdAt: new Date("2026-12-07T10:00:00").getTime() };
    expect(adherence(fresh, WED)).toMatchObject({ scheduled: 2, countedWeeks: 1 }); // Mon, Tue only
  });
  it("states: a first missed dose is almost (F-729), on track at 70% or more, slipping below", () => {
    const fresh = { ...daily(), createdAt: new Date("2026-12-08T10:00:00").getTime() };
    expect(supplementCard([fresh], TODAY).state).toBe("almost"); // fewer than 2 finished doses: judged, one miss is never slipping
    const good = daily(ticks(every(addDays(WED, -27), addDays(WED, -1))));
    expect(supplementCard([good], TODAY)).toMatchObject({ state: "onTrack", sentence: "Vit d: taken on time 4 of 4 weeks".replace("Vit d", "Vitamin d") });
    const half = daily(ticks(every(addDays(WED, -27), addDays(WED, -1)).filter((_, i) => i % 2 === 0)));
    const c = supplementCard([half], TODAY);
    expect(c.state).toBe("almost"); // about half: 50-69% is "almost" (F-723)
    expect(c.reason).toMatch(/scheduled doses ticked/);
    expect(c.visual).toMatchObject({ type: "steps", total: 4 });
    const third = daily(ticks(every(addDays(WED, -27), addDays(WED, -1)).filter((_, i) => i % 3 === 0)));
    expect(supplementCard([third], TODAY).state).toBe("slipping");
    expect(supplementCard([], TODAY)).toBeNull();
  });
  it("F-725: one finished dose taken on time is on track; one missed is almost; none finished is waiting; two or more use the bands", () => {
    const created = (d) => new Date(`${d}T10:00:00`).getTime();
    const one = (taken) => ({ ...daily(taken ? ticks([addDays(WED, -1)]) : undefined), createdAt: created(addDays(WED, -1)) });
    const ok = supplementCard([one(true)], TODAY);
    expect(ok).toMatchObject({ state: "onTrack", result: "On time 1 of 1 week", nudge: "Keeping to your schedule" });
    expect(ok.reason).toBe("");
    expect(supplementCard([one(false)], TODAY).state).toBe("almost");
    expect(supplementCard([{ ...daily(), createdAt: created(WED) }], TODAY).state).toBe("waiting"); // nothing finished yet
    const two = (a, b) => ({ ...daily(ticks([a, b].filter(Boolean))), createdAt: created(addDays(WED, -2)) });
    expect(supplementCard([two(addDays(WED, -2), addDays(WED, -1))], TODAY).state).toBe("onTrack");
    expect(supplementCard([two(addDays(WED, -2), null)], TODAY).state).toBe("almost"); // 1 of 2 = 50%
    expect(supplementCard([two(null, null)], TODAY).state).toBe("slipping");
  });
  it("with several supplements the card names the one furthest behind and counts the others", () => {
    const good = daily(ticks(every(addDays(WED, -27), addDays(WED, -1))));
    const poor = mk("Zinc", { type: "daily" }, ticks(every(addDays(WED, -27), addDays(WED, -1)).filter((_, i) => i % 3 === 0)));
    const c = supplementCard([good, poor], TODAY);
    expect(c.state).toBe("slipping");
    expect(c.sentence.startsWith("Zinc:")).toBe(true);
    expect(c.nudge).toMatch(/1 more supplement$/);
  });
  it("wording has no advice and no judgement; the card only exists with a supplement, and it goes to Nutrition", () => {
    const c = supplementCard([daily()], TODAY);
    expect(`${c.sentence} ${c.nudge}`).not.toMatch(/should|must|catch up|double|bad|fail|too much|lazy/i);
    expect(c.route).toBe("/nutrition");
    expect(buildGoalTracker({ today: TODAY, supplements: [] }).goals.some((g) => g.area === "supplements")).toBe(false);
    expect(buildGoalTracker({ today: TODAY, supplements: [daily()] }).goals.some((g) => g.id === "supplements")).toBe(true);
  });
  it("the goal key and its seen/snooze state are in the data inventory", () => {
    expect(read("docs/device-data.md")).toContain("nutricheck-goal-tracker-seen");
    expect(read("docs/device-data.md")).toMatch(/supplement-due|due-today/i);
  });
});

describe("email reminders: off by default, opt-in per supplement, plain", () => {
  const day = "2026-12-09";
  const db = (users, marks = new Set()) => ({
    marks,
    collection: () => ({
      get: async () => ({ docs: Object.entries(users).map(([id, u]) => ({ id, data: () => u.doc })), size: Object.keys(users).length }),
      doc: (uid) => ({ collection: (sub) => ({
        get: async () => ({ docs: (users[uid][sub] || []).map((d) => ({ data: () => d })) }),
        doc: (key) => ({
          create: async () => { const k = `${uid}/${sub}/${key}`; if (marks.has(k)) { const e = new Error("already exists"); e.code = 6; throw e; } marks.add(k); },
          delete: async () => { marks.delete(`${uid}/${sub}/${key}`); },
        }),
      }) }),
    }),
  });
  const sup = (extra) => ({ name: "Vit D", nutrient: "vitaminD", dose: { amount: 1000, unit: "IU" }, schedule: { type: "daily" }, createdAt: made, ...extra });
  const morning = new Date("2026-12-09T04:30:00Z"); // 10:00 India time
  const env = { SUPPLEMENT_EMAIL_REMINDERS: "on" };

  it("the switch is off unless the server says exactly 'on'", () => {
    expect(supplementEmailsEnabled({})).toBe(false);
    expect(supplementEmailsEnabled({ SUPPLEMENT_EMAIL_REMINDERS: "true" })).toBe(false);
    expect(supplementEmailsEnabled({ SUPPLEMENT_EMAIL_REMINDERS: "on" })).toBe(true);
    expect(dailyCap({})).toBe(200);
    const fn = read("netlify/functions/daily-reminders.mjs");
    expect(fn).toMatch(/if \(supplementEmailsEnabled\(\)\)/);
  });
  it("with the switch off nothing is read or sent", async () => {
    const send = vi.fn(); const collection = vi.fn();
    const r = await runSupplementReminders({ db: { collection }, send, now: morning, env: {} });
    expect(r).toEqual({ enabled: false });
    expect(collection).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("only supplements the person opted in, due that day, not ticked", () => {
    expect(dueForEmail([sup({})], day)).toEqual([]); // not opted in
    expect(dueForEmail([sup({ emailReminder: true })], day)).toHaveLength(1);
    expect(dueForEmail([sup({ emailReminder: true, taken: { [day]: true } })], day)).toEqual([]);
    expect(dueForEmail([sup({ emailReminder: true, schedule: { type: "weekly", days: [1] } })], day)).toEqual([]); // Monday only
  });
  it("sends one plain email per person per day, honours the reminder opt-out, the morning slot and the cap", async () => {
    const users = {
      a: { doc: { authInfo: { email: "a@example.test" } }, healthSupplements: [sup({ emailReminder: true }), sup({ name: "B", emailReminder: true })] },
      b: { doc: { authInfo: { email: "b@example.test" }, reminders: { email: false } }, healthSupplements: [sup({ emailReminder: true })] },
      c: { doc: { authInfo: { email: "c@example.test" } }, healthSupplements: [sup({})] },
    };
    const send = vi.fn(async () => {});
    const marks = new Set();
    const r = await runSupplementReminders({ db: db(users, marks), send, now: morning, env });
    expect(r).toMatchObject({ enabled: true, eligible: 1, sent: 1 });
    expect(send).toHaveBeenCalledTimes(1);
    const [to, subject, html] = send.mock.calls[0];
    expect(to).toBe("a@example.test");
    expect(subject).toBe("A supplement is due today");
    expect(html).not.toMatch(/Vit D|\b1000\b|\bIU\b|vitamin/i); // no names, doses or values
    expect(html).toMatch(/Turn off reminder emails in Settings/);
    const again = await runSupplementReminders({ db: db(users, marks), send, now: morning, env });
    expect(again.sent).toBe(0); // the day marker stops a second email
    expect(again.skipped).toBe(1);
    expect((await runSupplementReminders({ db: db(users), send, now: new Date("2026-12-09T14:30:00Z"), env })).skipped).toMatch(/morning/);
    const capped = await runSupplementReminders({ db: db({ ...users, a2: users.a }), send: vi.fn(async () => {}), now: morning, env: { ...env, SUPPLEMENT_EMAIL_DAILY_CAP: "1" } });
    expect(capped.sent).toBe(1);
    const dry = await runSupplementReminders({ db: db(users), send: vi.fn(), now: morning, env, dryRun: true });
    expect(dry).toMatchObject({ eligible: 1, sent: 0, dryRun: true });
  });
  it("a failed send releases the day marker; the body is plain and has no values", async () => {
    const users = { a: { doc: { authInfo: { email: "a@example.test" } }, healthSupplements: [sup({ emailReminder: true })] } };
    const marks = new Set();
    const r = await runSupplementReminders({ db: db(users, marks), send: vi.fn(async () => { throw new Error("smtp down"); }), now: morning, env });
    expect(r.sent).toBe(0);
    expect(marks.size).toBe(0);
    expect(buildSupplementEmail().html).not.toMatch(/\d+\s?(mg|iu|µg)/i);
    for (const f of ["netlify/lib/supplementReminders.mjs"]) expect(read(f)).not.toMatch(/console\.(log|error)\([^)]*(email|name|to\b)/);
    expect(COPY.tracker.missedNote).toBe("Follow what your doctor told you.");
  });
});
