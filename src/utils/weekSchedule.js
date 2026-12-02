// Which workout falls on which weekday this week, and moving one when you can't make it.
// The plan gives each session a weekday (4 a week: Mon, Tue, Thu, Fri). Moving today's workout to tomorrow
// pushes everything after it one day later, and whatever would pass Sunday is missed. It only changes the
// week it was made in: next week goes back to the plan.
import { WEEKDAYS } from "./planRules.js";

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEK_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The Monday (YYYY-MM-DD) of the week a date is in. */
export const mondayOf = (date) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
};

/** The plan's own days: { Mon: 0, Tue: 1, Thu: 2, Fri: 3 } (session index by weekday). */
export const plannedSchedule = (sessionCount) => Object.fromEntries((WEEKDAYS[sessionCount] || []).map((d, i) => [d, i]));

/**
 * The days for the week `date` is in: the moved ones when a move was made that week for this plan, else the plan's.
 * shift: { week: "YYYY-MM-DD", count: sessions in the plan, days: { Tue: 1, ... }, missed: [session index] } | null
 */
export const scheduleFor = (sessionCount, shift, date = new Date()) =>
  shift && shift.week === mondayOf(date) && shift.count === sessionCount && shift.days ? shift.days : plannedSchedule(sessionCount);

/** The weekday a session is on (null when it was moved past Sunday or isn't scheduled). */
export const dayOfSession = (schedule, index) => Object.keys(schedule).find((d) => schedule[d] === index) ?? null;

/** Per session index, its weekday (or null): what the week-adjusting logic reads. */
export const sessionDays = (schedule, sessionCount) => Array.from({ length: sessionCount }, (_, i) => dayOfSession(schedule, i));

/**
 * Move the workout on `fromDay` to the next day. A workout already there moves to the day after, and so on;
 * one pushed past Sunday is missed. -> { days, missed: [indexes] }
 */
export function moveToNextDay(schedule, fromDay) {
  const days = { ...schedule };
  let carry = days[fromDay];
  if (carry === undefined) return { days: schedule, missed: [] };
  delete days[fromDay];
  const missed = [];
  for (let pos = WEEK_ORDER.indexOf(fromDay) + 1; carry !== undefined; pos += 1) {
    if (pos >= WEEK_ORDER.length) { missed.push(carry); break; }
    const day = WEEK_ORDER[pos];
    const there = days[day];
    days[day] = carry;
    carry = there;
  }
  return { days, missed };
}

/** The shift to save after moving today's workout, keeping what an earlier move this week already did. */
export function shiftAfterMove({ sessionCount, shift, fromDay, today = new Date() }) {
  const current = scheduleFor(sessionCount, shift, today);
  const { days, missed } = moveToNextDay(current, fromDay);
  const earlier = shift && shift.week === mondayOf(today) && shift.count === sessionCount ? shift.missed || [] : [];
  return { week: mondayOf(today), count: sessionCount, days, missed: [...earlier, ...missed] };
}

export const weekdayOf = (date) => DAY_NAMES[date.getDay()];
export const tomorrowName = (date) => WEEK_ORDER[(WEEK_ORDER.indexOf(weekdayOf(date)) + 1) % 7];

export const LONG_DAY = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
