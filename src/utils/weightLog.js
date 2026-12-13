// Weight check-ins (F-726): one value per day, { date, kg, createdAt }, kept as a map { "2026-12-01": { kg, createdAt } }.
// Pure (no storage, no Firebase) so the rules can be tested. The current weight on the profile is always the latest remaining check-in.
import { inBodyRange } from "./bodyRanges.js";

export const DUE_DAYS = 7; // a check-in is due once the last one is older than this
export const OVERDUE_DAYS = 14; // and overdue past this
export const BIG_JUMP_KG = 3; // a change this large since the last check-in asks "Is this right?"

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const r1 = (n) => Math.round(n * 10) / 10;

/** A clean map: bad rows dropped, kg rounded to 0.1. */
export function normalizeLog(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [date, v] of Object.entries(raw)) {
    const kg = Number(v?.kg);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(kg) && kg > 0) out[date] = { kg: r1(kg), createdAt: Number(v.createdAt) || 0 };
  }
  return out;
}

/** Oldest first: [{ date, kg, createdAt }]. */
export const logArray = (map) => Object.entries(normalizeLog(map)).map(([date, v]) => ({ date, ...v })).sort((a, b) => a.date.localeCompare(b.date));
export const latestCheckIn = (map) => logArray(map).at(-1) || null;

/** Why a value cannot be saved, or "". today: "YYYY-MM-DD". Future days are refused (F-432). */
export function checkInProblem(date, kg, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return "Pick a date.";
  if (date > today) return "That date is in the future.";
  if (!inBodyRange("weight", kg)) return "Enter a weight between 20 and 300 kg.";
  return "";
}

/** One check-in a day: a second one on the same day replaces it. */
export const upsertCheckIn = (map, date, kg, now = Date.now()) => ({ ...normalizeLog(map), [date]: { kg: r1(Number(kg)), createdAt: now } });
export function removeCheckIn(map, date) { const { [date]: _gone, ...rest } = normalizeLog(map); return rest; }

/** Moving a check-in to another day (edit): the old day goes, the new one takes the value. */
export const moveCheckIn = (map, from, to, kg, now = Date.now()) => upsertCheckIn(from === to ? map : removeCheckIn(map, from), to, kg, now);

/** "69.5 kg, down 0.5 kg since the last check-in" pieces for row i of an oldest-first array. */
export function changeSince(rows, i) {
  if (i <= 0) return null;
  const d = r1(rows[i].kg - rows[i - 1].kg);
  return d === 0 ? { dir: "same", kg: 0 } : { dir: d < 0 ? "down" : "up", kg: Math.abs(d) };
}
export const changeText = (c) => (!c ? "First check-in" : c.dir === "same" ? "No change" : `${c.dir === "down" ? "Down" : "Up"} ${c.kg} kg`);

/** Whole days from a check-in date to today (both "YYYY-MM-DD"). */
export const daysAgo = (date, today) => Math.round((new Date(`${today}T12:00:00`) - new Date(`${date}T12:00:00`)) / 86400000);

/** Two places can hold check-ins (this device, the account): the newest write of each day wins. */
export function mergeLogs(local, remote) {
  const out = { ...normalizeLog(local) };
  for (const [date, v] of Object.entries(normalizeLog(remote))) if (!out[date] || v.createdAt >= out[date].createdAt) out[date] = v;
  return out;
}

/** The first check-in from a profile that has a weight but no log yet: dated by weightUpdatedAt (or today). */
export function backfillFromProfile(profile, today) {
  const kg = Number(profile?.weight);
  if (!(kg > 0)) return {};
  const at = profile?.weightUpdatedAt ? new Date(profile.weightUpdatedAt) : null;
  const date = at && !Number.isNaN(at.getTime()) ? dayKey(at) : today;
  return { [date > today ? today : date]: { kg: r1(kg), createdAt: at && !Number.isNaN(at.getTime()) ? at.getTime() : 0 } };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "29 Nov" */
export const dayMonth = (d) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
/** The summary a screen reader hears for the chart. */
export const chartSummary = (points, goal) => points.length === 1
  ? `Weight check-in: ${points[0].kg} kg on ${dayMonth(points[0].date)}, goal ${goal} kg`
  : `Weight check-ins: ${points[0].kg} kg on ${dayMonth(points[0].date)} to ${points.at(-1).kg} kg on ${dayMonth(points.at(-1).date)}, goal ${goal} kg`;

// F-730: after a check-in, a new one waits LOCK_DAYS days (weekly check-in). Editing or deleting an existing entry is never locked.
export const LOCK_DAYS = 7;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Local date n days after "YYYY-MM-DD". */
export const addDays = (date, n) => dayKey(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + n));
/** "Mon 21 Dec" */
export const weekdayDate = (date) => `${WEEKDAYS[new Date(`${date}T12:00:00`).getDay()]} ${dayMonth(date)}`;
/** Where the weekly lock stands: { last, days, locked, due, overdue, nextDate, nextText }. No check-in yet: never locked. */
export function lockInfo(map, today) {
  const last = latestCheckIn(map);
  if (!last) return { last: null, days: null, locked: false, due: false, overdue: false, nextDate: null, nextText: "" };
  const days = daysAgo(last.date, today);
  const nextDate = addDays(last.date, LOCK_DAYS);
  return { last, days, locked: days < LOCK_DAYS, due: days > DUE_DAYS, overdue: days > OVERDUE_DAYS, nextDate, nextText: weekdayDate(nextDate) };
}
export const lockReason = (info) => (info.locked ? `Next check-in on ${info.nextText}` : "");
/** "9 days", "3 weeks" since the last weigh-in. */
export const sinceText = (days) => (days < 14 ? `${days} ${days === 1 ? "day" : "days"}` : days < 60 ? `${Math.floor(days / 7)} weeks` : `${Math.floor(days / 30)} months`);

export class CheckInLockedError extends Error {
  constructor(info) { super(`Weight can be updated again on ${info.nextText}. To fix a mistake, edit your last check-in.`); this.name = "CheckInLockedError"; }
}
