// Small, pure helpers behind the Home widgets, so the numbers can be tested without a screen.
import { scheduleFor, dayOfSession, DAY_NAMES } from "./weekSchedule.js";
import { fmtWater } from "./waterMath.js";
import { partStatus } from "./workoutStats.js";
import { PART_LABEL } from "./gymPlan.js";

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

// ---- The weekly review on Home: one line per area, each with a verdict ("good", "ok", "low" or "none") ----

const lastDates = (today, n) => Array.from({ length: n }, (_, i) => formatDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)));
const list = (xs) => (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, 2).join(", ")} +${xs.length - 2} more`);

/** Hydration over the last n days: how many days the goal was met and the daily average. days: { "YYYY-MM-DD": { ml } } */
export function hydrationReview(days, goalMl, today = new Date(), n = 7) {
  const dates = lastDates(today, n);
  const ml = dates.map((d) => Number(days?.[d]?.ml) || 0);
  const total = ml.reduce((a, b) => a + b, 0);
  const met = goalMl > 0 ? ml.filter((v) => v >= goalMl).length : 0;
  if (!total) return { verdict: "none", text: "No water logged this week" };
  const avg = Math.round(total / n / 50) * 50;
  return { verdict: met >= 5 ? "good" : met >= 3 || avg >= goalMl * 0.75 ? "ok" : "low", text: `Goal met ${met} of ${n} days · about ${fmtWater(avg)} a day` };
}

/** Meditation over the last n days: days on goal and minutes in all. days: { date: { minutes } } */
export function mindReview(days, goalMin, today = new Date(), n = 7) {
  const dates = lastDates(today, n);
  const mins = dates.map((d) => Number(days?.[d]?.minutes) || 0);
  const total = mins.reduce((a, b) => a + b, 0);
  const met = goalMin > 0 ? mins.filter((v) => v >= goalMin).length : 0;
  if (!total) return { verdict: "none", text: "No meditation this week" };
  return { verdict: met >= 5 ? "good" : met >= 3 ? "ok" : "low", text: `${met} of ${n} days on goal · ${total} min in all` };
}

/** Food over the last n days: days logged, the average on those days against the goal. history: [{ date, nutrition }] */
export function nutritionReview(history, goalKcal, today = new Date(), n = 7) {
  const dates = new Set(lastDates(today, n));
  const byDay = {};
  (history || []).forEach((e) => { if (dates.has(e.date)) byDay[e.date] = (byDay[e.date] || 0) + (Number(e.nutrition?.calories) || 0); });
  const logged = Object.keys(byDay).length;
  if (!logged) return { verdict: "none", text: "No food logged this week" };
  const avg = Math.round(Object.values(byDay).reduce((a, b) => a + b, 0) / logged);
  const off = goalKcal > 0 ? avg / goalKcal : 1;
  const side = off > 1.1 ? " · over your goal" : off < 0.8 ? " · under your goal" : " · on target";
  return { verdict: logged >= 5 && off >= 0.8 && off <= 1.1 ? "good" : logged <= 2 || off > 1.25 || off < 0.6 ? "low" : "ok", text: `${logged} of ${n} days logged · avg ${avg.toLocaleString()} kcal${side}` };
}

/** Training this week against the plan: which body parts are behind or done. week: partWeek(...), plan: the current plan */
export function bodyReview(plan, week, today = new Date()) {
  if (!plan) return { verdict: "none", text: "No workout plan yet" };
  const parts = Object.keys(plan.days || {}).filter((p) => plan.days[p] > 0);
  const states = parts.map((p) => ({ p, ...partStatus({ doneSets: week?.[p]?.sets || 0, plannedSets: plan.weeklySets?.[p] || 0 }, today) }));
  const behind = states.filter((s) => s.state === "behind").map((s) => PART_LABEL[s.p] || s.p);
  const done = states.filter((s) => s.state === "done").map((s) => PART_LABEL[s.p] || s.p);
  const sets = parts.reduce((t, p) => t + (week?.[p]?.sets || 0), 0);
  const planned = parts.reduce((t, p) => t + (plan.weeklySets?.[p] || 0), 0);
  if (!sets) return { verdict: today.getDay() === 1 || today.getDay() === 0 ? "none" : "low", text: `Nothing logged yet · ${planned} sets planned` };
  if (behind.length) return { verdict: "low", text: `${sets}/${planned} sets · behind on ${list(behind)}` };
  return { verdict: done.length ? "good" : "ok", text: `${sets}/${planned} sets · ${done.length ? `${list(done)} done` : "on track"}` };
}

/** The last n days ending today, oldest first, for a bar chart: [{ date, value }] from a { date: day } map and the day's number field. */
export function daySeries(days, field, today = new Date(), n = 7) {
  return lastDates(today, n).reverse().map((date) => ({ date, value: Number(days?.[date]?.[field]) || 0 }));
}
