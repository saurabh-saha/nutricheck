// Meditation maths with no storage in it, so it can be tested on its own.
export const DEFAULT_MEDITATION_GOAL = 10;
export const MEDITATION_MIN = 5;
export const MEDITATION_MAX = 60;
export const MEDITATION_PRESETS = [5, 10, 15, 20];

const num = (v) => Number(v) || 0;
const clampMinutes = (m) => Math.min(180, Math.max(1, Math.round(num(m))));

/** The daily goal in minutes: whole minutes from 5 to 60 (10 when nothing valid was set). */
export const meditationGoalOf = (v) => (num(v) > 0 ? Math.min(MEDITATION_MAX, Math.max(MEDITATION_MIN, Math.round(num(v)))) : DEFAULT_MEDITATION_GOAL);

/** "10 min", "1 h 5 min". */
export const fmtMinutes = (m) => {
  const v = Math.max(0, Math.round(num(m)));
  if (v < 60) return `${v} min`;
  return v % 60 ? `${Math.floor(v / 60)} h ${v % 60} min` : `${v / 60} h`;
};

/** Share of the goal done, 0 to 100. */
export const meditationPct = (minutes, goal) => (num(goal) > 0 ? Math.min(100, Math.round((num(minutes) / num(goal)) * 100)) : 0);

// A day is { minutes, logs: [{ id, minutes, at }] }; `minutes` is always the sum of the logs.
export const emptyDay = () => ({ minutes: 0, logs: [] });
const withLogs = (logs) => ({ minutes: logs.reduce((t, l) => t + num(l.minutes), 0), logs });

/** Whatever was stored for a day, as a day. Anything unreadable is an empty day. */
export function normalizeDay(v) {
  if (v && typeof v === "object" && Array.isArray(v.logs)) {
    return withLogs(v.logs.filter((l) => l && num(l.minutes) > 0).map((l, i) => ({ id: l.id || `l${i}`, minutes: Math.round(num(l.minutes)), at: l.at ?? null })));
  }
  const m = Math.round(num(typeof v === "object" ? v?.minutes : v));
  return m > 0 ? withLogs([{ id: "before", minutes: m, at: null }]) : emptyDay();
}

/** The day with one more session in it. */
export const addLog = (day, minutes, at = Date.now(), id = `${at}-${Math.random().toString(36).slice(2, 6)}`) =>
  num(minutes) > 0 ? withLogs([...normalizeDay(day).logs, { id, minutes: clampMinutes(minutes), at }]) : normalizeDay(day);

/** The day without one session. */
export const removeLog = (day, id) => withLogs(normalizeDay(day).logs.filter((l) => l.id !== id));

/** The day with one session's minutes changed (0 removes it). */
export const editLog = (day, id, minutes) =>
  withLogs(normalizeDay(day).logs.map((l) => (l.id === id ? { ...l, minutes: Math.round(num(minutes)) } : l)).filter((l) => l.minutes > 0));

/** Was the goal met that day? */
export const goalMet = (day, goal) => num(day?.minutes) >= num(goal) && num(goal) > 0;

/** "10:32 am", or "Earlier" when no time was kept. */
export const fmtTime = (at) => (at ? new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "Earlier");

/** Days can't be logged ahead of time: true when `date` is after `today`. */
export const isFutureDay = (date, today) => String(date) > String(today);

/** "Today", "Yesterday" or "Wed 2 Dec" for a day. */
export function dayTitle(date, today) {
  if (date === today) return "Today";
  const y = new Date(`${today}T12:00:00`); y.setDate(y.getDate() - 1);
  if (date === `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`) return "Yesterday";
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shift = (date, delta) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + delta); return ymd(d); };

/**
 * Days in a row the goal was met, counting back from `today`. Today not being done yet doesn't break the streak
 * (there is still time), so it counts from yesterday then.
 */
export function streakOf(days, goal, today) {
  let date = goalMet(days?.[today], goal) ? today : shift(today, -1);
  let n = 0;
  while (goalMet(days?.[date], goal)) { n += 1; date = shift(date, -1); }
  return n;
}

/** The last `count` days up to `today`, oldest first: [{ date, minutes, met }]. */
export const lastDays = (days, goal, today, count = 7) =>
  Array.from({ length: count }, (_, i) => {
    const date = shift(today, i - (count - 1));
    const minutes = num(days?.[date]?.minutes);
    return { date, minutes, met: goalMet({ minutes }, goal) };
  });
