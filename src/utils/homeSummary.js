// Small, pure helpers behind the Home widgets, so the numbers can be tested without a screen.
import { scheduleFor, dayOfSession, DAY_NAMES } from "./weekSchedule.js";

const formatDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Calories for the day against the goal: { eaten, goal, left, over, pct, empty }. */
export function foodToday(summary, intake) {
  const eaten = Math.round(Number(summary?.calories) || 0);
  const goal = Math.round(Number(intake?.calories) || 0);
  const left = goal - eaten;
  return {
    eaten, goal, left: Math.max(left, 0), over: Math.max(-left, 0),
    pct: goal > 0 ? Math.min(100, Math.round((eaten / goal) * 100)) : 0,
    empty: eaten === 0,
  };
}

/** The last `n` days ending `today`, oldest first: [{ date, logged }] for the dates that have something logged. */
export function lastDaysLogged(dates, today = new Date(), n = 7) {
  const have = new Set(dates);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (n - 1 - i));
    const date = formatDate(d);
    return { date, logged: have.has(date) };
  });
}

/** Planner line for the week: how many workouts, and which one is today's (null on a rest day or with no plan). */
export function plannerToday(plan, shift = null, today = new Date()) {
  const sessions = plan?.sessions ?? [];
  if (!sessions.length) return { perWeek: 0, today: null, next: null, index: null };
  const schedule = scheduleFor(sessions.length, shift, today);
  const weekday = DAY_NAMES[today.getDay()];
  const idx = schedule[weekday];
  const todayName = idx !== undefined ? sessions[idx]?.name ?? `Day ${idx + 1}` : null;
  // The next scheduled day after today this week, for rest days.
  let next = null;
  for (let step = 1; step <= 7 && !next; step += 1) {
    const day = DAY_NAMES[(today.getDay() + step) % 7];
    if (schedule[day] !== undefined) next = { day, name: sessions[schedule[day]]?.name ?? `Day ${schedule[day] + 1}` };
  }
  return { perWeek: sessions.length, today: todayName, next: todayName ? null : next, index: idx ?? null };
}

/** Sessions' weekday labels, used for the "Mon · Tue · Thu · Fri" strip. */
export const plannerDays = (plan, shift = null, today = new Date()) => {
  const sessions = plan?.sessions ?? [];
  const schedule = scheduleFor(sessions.length, shift, today);
  return sessions.map((_, i) => dayOfSession(schedule, i)).filter(Boolean);
};

/** Home widgets in display order: those with a lower `order` first, ties keep registry order. */
export const orderWidgets = (widgets) => widgets.map((w, i) => ({ w, i })).sort((a, b) => (a.w.order ?? 100) - (b.w.order ?? 100) || a.i - b.i).map(({ w }) => w);
