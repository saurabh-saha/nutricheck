// The supplement tracker on the Nutrition page: what is due today, what is coming later this week, a gentle note for a missed weekly dose,
// seven small dots per supplement, and the ticks kept on the device until they are saved (so today's tick works offline). Pure: no React,
// no Firestore. No advice: it never says how much to take or how to catch up.
import { WEEKDAYS, NUTRIENTS, isDue, takenOn, takenAt, fmtAmount, convertDose } from "./supplements.js";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (date) => new Date(`${date}T00:00:00`);

/** A "YYYY-MM-DD" date n days from another (local time, so month ends and clock changes are safe). */
export const addDays = (date, n) => { const d = at(date); d.setDate(d.getDate() + n); return iso(d); };
export const dayName = (date) => DAY_NAMES[at(date).getDay()];
/** The time of day to store on a tick: "08:15". */
export const nowTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const createdDate = (supp) => (Number.isFinite(supp.createdAt) ? iso(new Date(supp.createdAt)) : "0000-00-00");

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
      if (isDue(s, d)) { if (!takenOn(s, d)) out.push({ supp: s, date: d, day: dayName(d), line: `${s.name}: missed ${dayName(d)}` }); break; }
    }
  }
  return out;
}

/** Seven dots, oldest first, ending today: "done", "missed", "notDue", "pending" (today, not ticked yet) or "before" (before it was added). */
export function adherenceDots(supp, date) {
  const made = createdDate(supp);
  return Array.from({ length: 7 }, (_, k) => {
    const d = addDays(date, k - 6);
    const state = d < made ? "before" : !isDue(supp, d) ? "notDue" : takenOn(supp, d) ? "done" : d === date ? "pending" : "missed";
    return { date: d, day: WEEKDAYS[at(d).getDay()], state };
  });
}
const DOT_WORD = { done: "taken", missed: "not ticked", notDue: "not scheduled", pending: "not ticked yet", before: "before you added it" };
/** For screen readers: "Last 7 days: Mon taken, Tue not scheduled, …". */
export const dotsLabel = (dots) => `Last 7 days: ${dots.map((d) => `${d.day} ${DOT_WORD[d.state]}`).join(", ")}`;

/** The one line on the card: "2 due today · 1 taken", "Nothing due today", or "None yet · Add a supplement". */
export function trackerSummary(supps, date) {
  if (!(supps || []).length) return "None yet · Add a supplement";
  const due = dueToday(supps, date);
  if (!due.length) return "Nothing due today";
  const taken = due.filter((r) => r.taken).length;
  return `${due.length} due today · ${taken} taken`;
}

// How a supplement's nutrient maps onto the vitamin and mineral rings (EPA + DHA capsules belong to the omega-3 tile, not a ring).
const RING_NUTRIENT = { vitaminD: "vitaminD", vitaminB12: "b12", iron: "iron", calcium: "calcium", magnesium: "magnesium", zinc: "zinc", vitaminC: "vitaminC" };

/** What ticked supplements add to a ring today, in the ring's own unit (0 when none, a nutrient with no ring, or a unit that cannot convert). */
export function ringSupplement(supps, ringKey, ringUnit, date) {
  const nutrient = RING_NUTRIENT[ringKey];
  if (!nutrient) return 0;
  let total = 0;
  for (const s of supps || []) {
    if (s.nutrient !== nutrient || !takenOn(s, date)) continue;
    const v = convertDose(s.dose.amount, s.dose.unit, ringUnit, nutrient);
    if (v !== null) total += v;
  }
  return Math.round(total * 100) / 100;
}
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
