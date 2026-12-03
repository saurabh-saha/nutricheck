// How often to email someone who is not engaging. Pure: no Firestore, no mail,
// no clock of its own. Reusable for any email type: give each type a ladder.
//
// The ladder is the wait, in days, before the NEXT email, by how many emails
// in a row got no engagement. The first email goes out when the person is due;
// after that:
//   1 unanswered -> wait 7 days, 2 -> 14, 3 -> 30, 4 -> 60, 5 -> 120, 6+ -> 180
// Any engagement on or after the day of the last email puts them back to 0.
// Days are calendar days in `timeZone`, so the 10:00 and 20:00 runs on one day
// never disagree about whether something is due.

export const TIME_ZONE = 'Asia/Kolkata';

export const LADDERS = {
  // weekly, 2 weeks, monthly, 2 months, 4 months, then every 6 months
  reminder: [7, 14, 30, 60, 120, 180],
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 'YYYY-MM-DD' in the time zone for a Date, epoch ms, ISO string or Firestore Timestamp; a 'YYYY-MM-DD' string passes through. null if unusable. */
export const dayOf = (value, timeZone = TIME_ZONE) => {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && DAY_RE.test(value)) return value;
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
};

export const daysBetween = (from, to) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);

/** Days to wait after `count` unanswered emails. 0 emails: no wait. Past the end the last step repeats. */
export const waitDays = (count, ladder = LADDERS.reminder) =>
  count <= 0 ? 0 : ladder[Math.min(count, ladder.length) - 1];

const latest = (a, b) => (a && b ? (a > b ? a : b) : a || b || null);

/**
 * Should this person get this type of email now?
 *
 * @param state              what we stored: { count, lastSentAt, lastEngagedAt } or null
 * @param lastEngagementAt   the newest sign they used the app (log, visit...), any dayOf() input
 * @param lastSentLogAt      the newest send we know of from the send log (guards against a lost state write)
 * @param now                Date
 * @returns { send, reason, count, waitDays, dueDay, reset, next }
 *   count: unanswered emails so far (after any reset); next: the state to store if the email goes out.
 */
export function decideSend({ state = null, lastEngagementAt = null, lastSentLogAt = null, now = new Date(), type = 'reminder', ladder = LADDERS[type] || LADDERS.reminder, timeZone = TIME_ZONE }) {
  const today = dayOf(now, timeZone);
  const engagedDay = dayOf(lastEngagementAt, timeZone);
  const stateDay = dayOf(state?.lastSentAt, timeZone);
  const logDay = dayOf(lastSentLogAt, timeZone);
  const sentDay = latest(stateDay, logDay);

  // Engaged on or after the day of the stored send: back to the top of the ladder.
  const stateAnswered = Boolean(stateDay && engagedDay && engagedDay >= stateDay);
  let count = stateAnswered ? 0 : Math.max(0, Math.floor(Number(state?.count) || 0));
  // An email we know went out but the state never recorded (lost write, or a send outside the ladder).
  if (logDay && (!stateDay || logDay > stateDay)) count += 1;
  const reset = Boolean(sentDay && engagedDay && engagedDay >= sentDay);
  if (reset) count = 0;

  const wait = waitDays(count, ladder);
  const next = {
    count: count + 1,
    lastSentAt: now.toISOString(),
    lastEngagedAt: engagedDay ? engagedDay : null,
  };
  const base = { count, waitDays: wait, reset, next };

  if (!sentDay || count === 0) return { ...base, send: true, reason: reset ? 'reset' : 'first', dueDay: today };
  const elapsed = daysBetween(sentDay, today);
  const dueDay = new Date(Date.parse(`${sentDay}T12:00:00Z`) + wait * 86400000).toISOString().slice(0, 10);
  return elapsed >= wait
    ? { ...base, send: true, reason: 'due', dueDay }
    : { ...base, send: false, reason: 'waiting', dueDay };
}
