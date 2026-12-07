// The Health "streak": consecutive 6-month periods with at least one saved report, and when the next report is due. Pure; dates are
// "YYYY-MM-DD" in local time. No notifications yet (future work).

export const CYCLE_MONTHS = 6; // the default reminder interval
export const INTERVALS = [3, 6, 12]; // months the person can choose
/** A valid interval (3, 6 or 12 months), else the default 6. */
export const cleanInterval = (n) => (INTERVALS.includes(Number(n)) ? Number(n) : CYCLE_MONTHS);
export const SOON_DAYS = 28; // "due in N weeks" turns into a gentle heads-up this close to the date
export const NOW_DAYS = 7; // "due now" from a week before the date
export const GRACE_DAYS = 30; // the streak survives this long past the due date before it resets

const parse = (d) => { const [y, m, day] = String(d).split("-").map(Number); return { y, m, day }; };
const fmt = ({ y, m, day }) => `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m is 1 to 12

/** Add (or subtract) months to a date; a day that does not exist in the target month goes to its last day (31 Aug + 6 months = 28 Feb). */
export function addMonths(date, n) {
  const { y, m, day } = parse(date);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12), nm = (total % 12 + 12) % 12 + 1;
  return fmt({ y: ny, m: nm, day: Math.min(day, daysInMonth(ny, nm)) });
}
export const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);

/** The date the next report is due: the last report date plus the interval (6 months by default). */
export const nextDue = (lastDate, months = CYCLE_MONTHS) => addMonths(lastDate, cleanInterval(months));

/**
 * Consecutive periods of the chosen interval (6 months by default), counted back from the latest report, that each hold at least one report.
 * Period j covers (latest - 6(j+1) months, latest - 6j months]. A streak that is more than GRACE_DAYS overdue is 0.
 */
export function streakOf(reportDates, today, months = CYCLE_MONTHS) {
  months = cleanInterval(months);
  const dates = [...new Set((reportDates || []).filter(Boolean))].sort();
  if (!dates.length) return 0;
  const last = dates[dates.length - 1];
  if (today && daysBetween(nextDue(last, months), today) > GRACE_DAYS) return 0;
  let n = 0;
  for (let j = 0; ; j++) {
    const hi = addMonths(last, -months * j), lo = addMonths(last, -months * (j + 1));
    if (dates.some((d) => d > lo && d <= hi)) n += 1; else break;
  }
  return n;
}

/**
 * -> { streak, due, state: "none" | "ok" | "soon" | "now" | "overdue", days (until due, negative when overdue), weeks, label }.
 * "ok" is more than SOON_DAYS away, "soon" within it, "now" from NOW_DAYS before the date until it, "overdue" after it.
 */
export function cycleStatus(reportDates, today, months = CYCLE_MONTHS) {
  months = cleanInterval(months);
  const dates = [...new Set((reportDates || []).filter(Boolean))].sort();
  if (!dates.length) return { streak: 0, due: null, state: "none", days: null, weeks: null, label: "No report yet" };
  const due = nextDue(dates[dates.length - 1], months);
  const days = daysBetween(today, due);
  const weeks = Math.round(days / 7);
  const state = days < 0 ? "overdue" : days <= NOW_DAYS ? "now" : days <= SOON_DAYS ? "soon" : "ok";
  const label = state === "overdue" ? "overdue" : state === "now" ? "due now" : `due in ${weeks} week${weeks === 1 ? "" : "s"}`;
  return { streak: streakOf(dates, today, months), months, due, state, days, weeks, label };
}

/**
 * The last few cycles, oldest first, for the streak sheet: [{ from, to, state }] with state "done" (a report in it), "missed", or for the
 * current one "upcoming" / "overdue". Periods are anchored on the latest report, like the streak; the current cycle runs from it to its due date.
 */
export function cycleHistory(reportDates, today, months = CYCLE_MONTHS, count = 5) {
  months = cleanInterval(months);
  const dates = [...new Set((reportDates || []).filter(Boolean))].sort();
  if (!dates.length) return [];
  const last = dates[dates.length - 1];
  const out = [];
  for (let j = count - 2; j >= 0; j--) {
    const to = addMonths(last, -months * j), from = addMonths(last, -months * (j + 1));
    out.push({ from, to, state: dates.some((d) => d > from && d <= to) ? "done" : "missed" });
  }
  const due = nextDue(last, months);
  out.push({ from: last, to: due, state: today > due ? "overdue" : "upcoming" });
  return out;
}
