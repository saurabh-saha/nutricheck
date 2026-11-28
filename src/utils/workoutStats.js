// Gym numbers worked out from the logged exercises. Nothing here is stored:
// log sets, reps and weight, and everything else is calculated.
import { setsOf } from "./exercises.js";

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDate = (s) => new Date(`${s}T00:00:00`);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// Monday of the week that holds `d`.
const weekStart = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

/** Estimated one-rep max (Epley). One rep at a weight is that weight. */
export const epley = (kg, reps) => (kg > 0 && reps > 0 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : 0);

/** Sets, reps and volume (kg x reps) of one logged exercise. Only strength entries count. */
export function entryStats(e) {
  const out = { sets: 0, reps: 0, volume: 0, topKg: 0, e1rm: 0, best: null };
  if (!e || e.kind !== "reps") return out;
  for (const s of setsOf(e.amount).filter((x) => x.reps > 0)) {
    out.sets += 1;
    out.reps += s.reps;
    out.volume += s.reps * s.kg;
    out.topKg = Math.max(out.topKg, s.kg);
    const est = epley(s.kg, s.reps);
    if (est > out.e1rm) { out.e1rm = est; out.best = s; }
  }
  return out;
}

const sum = (list, key) => list.reduce((t, e) => t + entryStats(e)[key], 0);

/** One day's totals: { sets, reps, volume, exercises, burned }. */
export function dayTotals(entries) {
  return {
    sets: sum(entries, "sets"), reps: sum(entries, "reps"), volume: Math.round(sum(entries, "volume")),
    exercises: entries.length, burned: Math.round(entries.reduce((t, e) => t + (Number(e.calories) || 0), 0)),
  };
}

/** Last `days` days ending today: [{ date, volume, reps, sets, burned }]. */
export function weekSeries(entries, today = new Date(), days = 7) {
  return Array.from({ length: days }, (_, i) => {
    const date = ymd(addDays(today, i - (days - 1)));
    const t = dayTotals(entries.filter((e) => e.date === date));
    return { date, volume: t.volume, reps: t.reps, sets: t.sets, burned: t.burned };
  });
}

/** A month, Monday first: cells are null (padding) or { date, count }. */
export function monthGrid(entries, year, month) {
  const counts = {};
  entries.forEach((e) => { counts[e.date] = (counts[e.date] || 0) + 1; });
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const cells = Array(lead).fill(null);
  for (let d = 1; d <= total; d++) {
    const date = `${year}-${pad(month + 1)}-${pad(d)}`;
    cells.push({ date, day: d, count: counts[date] || 0 });
  }
  return cells;
}

/** Days with any exercise in the Monday-to-Sunday week that holds `today`. */
export function workoutDaysInWeek(entries, today = new Date()) {
  const start = weekStart(today);
  const days = new Set();
  for (let i = 0; i < 7; i++) days.add(ymd(addDays(start, i)));
  return new Set(entries.filter((e) => days.has(e.date)).map((e) => e.date)).size;
}

/** Weeks in a row that met the goal. This week counts once it is met; an unfinished one never breaks it. */
export function weekStreak(entries, goal, today = new Date()) {
  if (!goal) return 0;
  const byWeek = {};
  entries.forEach((e) => { (byWeek[ymd(weekStart(parseDate(e.date)))] ||= new Set()).add(e.date); });
  const met = (start) => (byWeek[ymd(start)]?.size || 0) >= goal;
  let start = weekStart(today);
  let n = 0;
  if (met(start)) n += 1;
  for (start = addDays(start, -7); met(start); start = addDays(start, -7)) n += 1;
  return n;
}

const newest = (a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0);

/** The most recent time this exercise was logged (before `date`, when given). */
export function lastSession(entries, exerciseId, before = null) {
  return entries
    .filter((e) => e.exerciseId === exerciseId && e.kind === "reps" && (!before || e.date < before || e.date === before))
    .sort(newest)[0] || null;
}

/** Per strength exercise: heaviest, best set, estimated 1RM and progression. Most recent first. */
export function exerciseSummaries(entries) {
  const by = {};
  entries.filter((e) => e.kind === "reps").forEach((e) => { (by[e.exerciseId] ||= []).push(e); });
  return Object.values(by).map((list) => {
    list.sort(newest);
    const stats = list.map((e) => ({ date: e.date, ...entryStats(e) }));
    const best = stats.reduce((b, s) => (s.e1rm > (b?.e1rm || 0) ? s : b), null);
    const byDay = {};
    stats.forEach((s) => {
      const d = (byDay[s.date] ||= { date: s.date, topKg: 0, e1rm: 0, volume: 0 });
      d.topKg = Math.max(d.topKg, s.topKg); d.e1rm = Math.max(d.e1rm, s.e1rm); d.volume += s.volume;
    });
    return {
      exerciseId: list[0].exerciseId, name: list[0].name, category: list[0].category,
      lastDate: list[0].date, sessions: Object.keys(byDay).length,
      heaviest: Math.max(...stats.map((s) => s.topKg)),
      bestSet: best?.best || null, e1rm: best ? Math.round(best.e1rm) : 0,
      history: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)),
    };
  }).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

/** Did `entry` beat everything logged before for this exercise? First time is not a record. */
export function recordsBroken(entries, entry) {
  const prior = entries.filter((e) => e.exerciseId === entry.exerciseId && e.kind === "reps" && e.id !== entry.id);
  if (!prior.length || entry.kind !== "reps") return { heaviest: false, e1rm: false };
  const mine = entryStats(entry);
  const before = prior.map(entryStats);
  return {
    heaviest: mine.topKg > 0 && mine.topKg > Math.max(...before.map((s) => s.topKg)),
    e1rm: mine.e1rm > Math.max(...before.map((s) => s.e1rm)) + 0.01,
  };
}
