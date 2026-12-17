// The supplement tracker on the Nutrition page: what is due today, what is coming later this week, a gentle note for a missed weekly dose,
// seven small dots per supplement, and the ticks kept on the device until they are saved (so today's tick works offline). Pure: no React,
// no Firestore. No advice: it never says how much to take or how to catch up.
import { WEEKDAYS, NUTRIENTS, titleName, isDue, takenOn, takenAt, fmtAmount, convertDose } from "./supplements.js";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (date) => new Date(`${date}T00:00:00`);

/** A "YYYY-MM-DD" date n days from another (local time, so month ends and clock changes are safe). */
export const addDays = (date, n) => { const d = at(date); d.setDate(d.getDate() + n); return iso(d); };
export const dayName = (date) => DAY_NAMES[at(date).getDay()];
/** The time of day to store on a tick: "08:15". */
export const nowTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const createdDate = (supp) => (Number.isFinite(supp.createdAt) ? iso(new Date(supp.createdAt)) : "0000-00-00");

/** A scheduled dose counts as taken when ticked that day, or late: ticked on a later day before the next scheduled day (a missed Wednesday taken on Thursday). */
export function doseTaken(supp, date) {
  if (takenOn(supp, date)) return true;
  for (let i = 1; i <= 6; i++) {
    const d = addDays(date, i);
    if (isDue(supp, d)) return false;
    if (takenOn(supp, d)) return true;
  }
  return false;
}

/** Today's scheduled doses: not ticked first, then ticked, each in the order they were added. -> [{ supp, taken, at }] */
export function dueToday(supps, date) {
  const rows = (supps || []).filter((s) => isDue(s, date)).map((s) => ({ supp: s, taken: takenOn(s, date), at: takenAt(s, date) }));
  return [...rows.filter((r) => !r.taken), ...rows.filter((r) => r.taken)];
}

/** Doses that are not due today but come up in the next 6 days ("Vitamin D 60,000 IU, due Monday"). Daily ones never appear. */
export function laterThisWeek(supps, date) {
  const out = [];
  for (const s of supps || []) {
    if (s.schedule.type === "daily" || isDue(s, date)) continue;
    for (let i = 1; i <= 6; i++) { const d = addDays(date, i); if (isDue(s, d)) { out.push({ supp: s, date: d, day: dayName(d), line: `${s.name} ${fmtAmount(s.dose.amount)} ${s.dose.unit}, due ${dayName(d)}` }); break; }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** A weekly or custom dose that was due in the last 6 days (not today) and was not ticked, after the supplement was added. One note each, the latest. */
export function missedDoses(supps, date) {
  const out = [];
  for (const s of supps || []) {
    if (s.schedule.type === "daily") continue;
    for (let i = 1; i <= 6; i++) {
      const d = addDays(date, -i);
      if (d < createdDate(s)) break;
      if (isDue(s, d)) { if (!doseTaken(s, d)) out.push({ supp: s, date: d, day: dayName(d), line: `${s.name}: missed ${dayName(d)}` }); break; }
    }
  }
  return out;
}

/** Seven dots, oldest first, ending today: "done", "missed", "notDue", "pending" (today, not ticked yet) or "before" (before it was added). */
export function adherenceDots(supp, date) {
  const made = createdDate(supp);
  return Array.from({ length: 7 }, (_, k) => {
    const d = addDays(date, k - 6);
    const state = d < made ? "before" : !isDue(supp, d) ? "notDue" : doseTaken(supp, d) ? "done" : d === date ? "pending" : "missed";
    return { date: d, day: WEEKDAYS[at(d).getDay()], state };
  });
}
const DOT_WORD = { done: "taken", missed: "not ticked", notDue: "not scheduled", pending: "not ticked yet", before: "before you added it" };
/** For screen readers: "Last 7 days: Mon taken, Tue not scheduled, …". */
export const dotsLabel = (dots) => `Last 7 days: ${dots.map((d) => `${d.day} ${DOT_WORD[d.state]}`).join(", ")}`;

/** The one line on the card: "2 due today · 1 taken", "Nothing due today", or "None yet". */
export function trackerSummary(supps, date) {
  if (!(supps || []).length) return "None yet";
  const due = dueToday(supps, date);
  if (!due.length) return "Nothing due today";
  const taken = due.filter((r) => r.taken).length;
  return `${due.length} due today · ${taken} taken`;
}

// ---- A dose covers its schedule window --------------------------------------------------------------------------------------------
/** How many days one tick covers: a daily dose, that day; a weekly dose, 7 days from the day it is taken; a custom dose, until the next scheduled day. */
export function windowDays(schedule, tickDate) {
  if (schedule.type === "daily") return 1;
  if (schedule.type === "weekly") return 7;
  const wd = at(tickDate).getDay();
  const next = schedule.days.find((d) => d > wd) ?? schedule.days[0] + 7;
  return Math.min(7, Math.max(1, next - wd));
}

/** The latest tick whose window includes `date`: { date, k (days ago), window } or null. */
export function coveringTick(supp, date) {
  for (let k = 0; k < 7; k++) {
    const t = addDays(date, -k);
    if (takenOn(supp, t)) { const window = windowDays(supp.schedule, t); if (k < window) return { date: t, k, window }; }
  }
  return null;
}

// How a supplement's nutrient maps onto the vitamin and mineral rings (EPA + DHA capsules belong to the omega-3 tile, not a ring).
const RING_NUTRIENT = { vitaminD: "vitaminD", vitaminB12: "b12", iron: "iron", calcium: "calcium", magnesium: "magnesium", zinc: "zinc", vitaminC: "vitaminC" };

/**
 * What the ticked supplements of one nutrient give on a day, in `unit`: each dose is shared over the days it covers (a weekly 60,000 IU dose
 * counts one seventh each day for seven days). A unit that cannot be converted adds nothing. No upper limit is computed or implied.
 */
export function supplementShare(supps, nutrient, unit, date) {
  let total = 0;
  for (const s of supps || []) {
    if (s.nutrient !== nutrient) continue;
    const c = coveringTick(s, date);
    if (!c) continue;
    const v = convertDose(s.dose.amount, s.dose.unit, unit, nutrient);
    if (v !== null) total += v / c.window;
  }
  return Math.round(total * 100) / 100;
}

/** The same for a vitamin or mineral ring (by its key), 0 for a ring with no supplement nutrient. */
export function ringSupplement(supps, ringKey, ringUnit, date) {
  const nutrient = RING_NUTRIENT[ringKey];
  return nutrient ? supplementShare(supps, nutrient, ringUnit, date) : 0;
}

const clock = (hhmm) => (hhmm ? `${Number(hhmm.slice(0, 2))}:${hhmm.slice(3)}` : "");
const whenText = (c, at) => { const t = clock(at); return `${c.k === 0 && c.window === 1 ? "Taken" : `Taken ${dayName(c.date)}`}${t ? ` ${t}` : ""}${c.window === 7 ? ", covers this week" : c.window > 1 ? `, covers ${c.window} days` : ""}`; };

/**
 * One nutrient's supplement lines for a day, for the breakdown in the sheet: what was taken (and what it covers), what is due and not taken,
 * and doses whose unit cannot be converted (listed, not counted). Plain wording, no judgement and no advice.
 * -> { rows: [{ supp, state: "taken" | "due" | "none", line, status, share, counted }], share }
 */
export function supplementBreakdown(supps, nutrient, unit, date) {
  const rows = [];
  for (const s of (supps || []).filter((x) => x.nutrient === nutrient)) {
    const conv = convertDose(s.dose.amount, s.dose.unit, unit, nutrient);
    const dose = `${s.name} ${fmtAmount(s.dose.amount)} ${s.dose.unit}${conv !== null && s.dose.unit !== unit ? ` (${fmtAmount(conv)} ${unit})` : ""}`;
    const c = coveringTick(s, date);
    if (c) {
      const share = conv !== null ? Math.round((conv / c.window) * 100) / 100 : 0;
      rows.push({ supp: s, state: "taken", line: dose, status: conv === null ? `${whenText(c, takenAt(s, c.date))}. Not counted: this unit can't be converted.` : `${whenText(c, takenAt(s, c.date))}${c.window > 1 ? `, counts ${fmtAmount(share)} ${unit} a day` : ""}`, share, counted: conv !== null });
      continue;
    }
    let status = "Not due today";
    if (isDue(s, date)) status = "Due, not taken";
    else { for (let k = 1; k <= 6; k++) { const d = addDays(date, -k); if (d < createdDate(s)) break; if (isDue(s, d)) { status = `Due ${dayName(d)}, not taken`; break; } } }
    rows.push({ supp: s, state: status === "Not due today" ? "none" : "due", line: dose, status: conv === null ? `${status}. Unit can't be converted.` : status, share: 0, counted: conv !== null });
  }
  return { rows, share: Math.round(rows.reduce((a, r) => a + r.share, 0) * 100) / 100 };
}
export { titleName };
export const knownNutrient = (key) => Boolean(NUTRIENTS[key]);

// ---- Ticks kept on the device until saved ------------------------------------------------------------------------------------------
// { [supplementId]: { [date]: "08:15" | false } }. Written the moment a tick is tapped, applied over what was loaded, and removed once the
// save is confirmed. Cleared on logout with everything else (see docs/device-data.md). Holds ids, dates and times only.
export const PENDING_KEY = "nutricheck-supplement-ticks";
export function readPending(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(PENDING_KEY) || "{}");
    const out = {};
    for (const [id, days] of Object.entries(raw && typeof raw === "object" ? raw : {})) {
      for (const [d, v] of Object.entries(days && typeof days === "object" ? days : {})) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(d) && (v === false || v === true || /^\d{2}:\d{2}$/.test(String(v)))) (out[id] ||= {})[d] = v;
      }
    }
    return out;
  } catch { return {}; }
}
export function writePending(pending, storage = globalThis.localStorage) {
  try { if (Object.keys(pending).length) storage?.setItem(PENDING_KEY, JSON.stringify(pending)); else storage?.removeItem(PENDING_KEY); } catch { /* private mode */ }
}
export function addPending(pending, id, date, value) {
  return { ...pending, [id]: { ...(pending[id] || {}), [date]: value === false ? false : value === true ? true : String(value) } };
}
export function dropPending(pending, id, date) {
  const days = { ...(pending[id] || {}) };
  delete days[date];
  const next = { ...pending };
  if (Object.keys(days).length) next[id] = days; else delete next[id];
  return next;
}
/** The supplement list with the unsaved ticks on top (a false removes a tick). */
export function applyPending(list, pending) {
  return (list || []).map((s) => {
    const days = pending[s.id];
    if (!days) return s;
    const taken = { ...(s.taken || {}) };
    for (const [d, v] of Object.entries(days)) { if (v === false) delete taken[d]; else taken[d] = v; }
    return { ...s, taken };
  });
}

// ---- Rows for the card: every supplement, loggable any time ------------------------------------------------------------------------

/** The next scheduled day after `date` (within a week): { date, day } or null. */
export function nextDue(supp, date) {
  for (let i = 1; i <= 7; i++) { const d = addDays(date, i); if (isDue(supp, d)) return { date: d, day: dayName(d) }; }
  return null;
}

/**
 * Every supplement as a row, so a dose can be logged any time: not-yet-taken due doses first, then taken ones, then the rest.
 * -> [{ supp, name, due, taken, at, unscheduled (taken on a day it was not scheduled), next: "Due today" | "Next: Tuesday" | "Next: tomorrow", dots }]
 */
export function supplementRows(supps, date) {
  const rows = (supps || []).map((supp) => {
    const due = isDue(supp, date), taken = takenOn(supp, date);
    const nx = nextDue(supp, date);
    const next = due && !taken ? "Due today" : nx ? `Next: ${nx.date === addDays(date, 1) ? "tomorrow" : nx.day}` : "";
    const c = !taken ? coveringTick(supp, date) : null; // a weekly or custom dose ticked earlier still covers today
    return { supp, name: titleName(supp.name), due, taken, at: takenAt(supp, date), cover: c ? { date: c.date, day: dayName(c.date), at: takenAt(supp, c.date) } : null, unscheduled: taken && !due, next, dots: adherenceDots(supp, date) };
  });
  const rank = (r) => (r.due && !r.taken ? 0 : r.taken ? 1 : 2);
  return rows.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map(({ r }) => r);
}

/** How many scheduled doses are due today and not ticked yet (for the Nutrition tab badge and the Home nudge). */
export const dueCount = (supps, date) => (supps || []).filter((s) => isDue(s, date) && !takenOn(s, date)).length;

// ---- Adherence over the last four weeks (the Supplements goal) ----------------------------------------------------------------------
/**
 * Four 7-day blocks ending today, oldest first. A block counts when it had at least one scheduled dose (after the supplement was added; today
 * only when already ticked, since it is not over yet) and is "done" when every one of them was ticked on its scheduled day.
 * -> { weeks: [{ counted, done, scheduled, taken }], doneWeeks, countedWeeks, scheduled, taken }
 */
export function adherence(supp, date) {
  const made = createdDate(supp);
  const weeks = Array.from({ length: 4 }, (_, w) => {
    let scheduled = 0, taken = 0;
    for (let k = 0; k < 7; k++) {
      const d = addDays(date, -(27 - (w * 7 + k)));
      if (d < made || !isDue(supp, d)) continue;
      const got = doseTaken(supp, d);
      if (d === date && !got) continue; // today is not over
      scheduled++; if (got) taken++;
    }
    return { counted: scheduled > 0, done: scheduled > 0 && taken === scheduled, scheduled, taken };
  });
  return { weeks, doneWeeks: weeks.filter((x) => x.done).length, countedWeeks: weeks.filter((x) => x.counted).length, scheduled: weeks.reduce((a, x) => a + x.scheduled, 0), taken: weeks.reduce((a, x) => a + x.taken, 0) };
}

// ---- History: every dose taken ------------------------------------------------------------------------------------------------------
/**
 * Every dose ticked, newest first: [{ id, supp, name, date, at, scheduled }]. `scheduled` is true when the supplement was due that day, false for an extra dose.
 * `query` filters by name (case-insensitive). A supplement keeps its last 120 days of ticks.
 */
export function doseHistory(supps, query = "") {
  const q = String(query || "").trim().toLowerCase();
  const out = [];
  for (const supp of supps || []) {
    const name = titleName(supp.name);
    if (q && !name.toLowerCase().includes(q)) continue;
    for (const date of Object.keys(supp.taken || {})) {
      if (!takenOn(supp, date)) continue;
      out.push({ id: `${supp.id}|${date}`, supp, name, date, at: takenAt(supp, date), scheduled: isDue(supp, date) });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || (b.at || "").localeCompare(a.at || "") || a.name.localeCompare(b.name));
}

/** The doses grouped by day, newest day first: [{ date, doses }]. */
export function groupByDay(doses) {
  const days = [];
  for (const d of doses) { const last = days[days.length - 1]; if (last && last.date === d.date) last.doses.push(d); else days.push({ date: d.date, doses: [d] }); }
  return days;
}
