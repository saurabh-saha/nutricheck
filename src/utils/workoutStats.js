// Gym numbers worked out from the logged exercises. Nothing here is stored:
// log sets, reps and weight, and everything else is calculated.
import { setsOf } from "./exercises.js";
import { PARTS } from "./gymPlan.js";
import { ratioOf } from "./planFix.js";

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
    bodyweightReps: entries.reduce((t, e) => t + (e.kind === "reps" ? setsOf(e.amount).filter((x) => x.kg === 0).reduce((r, x) => r + x.reps, 0) : 0), 0),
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

/**
 * The last `weeks` Monday-to-Sunday weeks, oldest first, the current one last: [{ start, volume, reps, sets, burned }].
 * Weekly totals show progression: is this week bigger than the ones before?
 */
export function weeklySeries(entries, today = new Date(), weeks = 8) {
  const thisMonday = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(thisMonday, -7 * (weeks - 1 - i));
    const from = ymd(start), to = ymd(addDays(start, 6));
    const t = dayTotals(entries.filter((e) => e.date >= from && e.date <= to));
    return { start: from, volume: t.volume, reps: t.reps, sets: t.sets, burned: t.burned };
  });
}

/** This period against the one before: { change: percent (rounded) | null, last }. null when there was nothing before to compare to. */
export function changeVsLast(values) {
  const now = values[values.length - 1] || 0;
  const last = values[values.length - 2] || 0;
  return { now, last, change: last > 0 ? Math.round(((now - last) / last) * 100) : null };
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

// ---- The day as exercise cards, progress against last time, muscle sets, streak ----

export const WEEKLY_SET_TARGET = 12; // sets per muscle per week; 10-20 is the usual range for growth

/**
 * The sets in a few words: "12, 10, 8 × 30 kg", "12×30 · 10×35 kg", with no weight "12, 12, 12 reps".
 * Sets with and without a weight mixed: each weighted one carries its own kg ("12 × 25 kg · 12 · 12").
 */
export function setsSummary(sets) {
  if (!sets.length) return "";
  const kgs = [...new Set(sets.map((s) => s.kg))];
  if (kgs.length === 1) return kgs[0] ? `${sets.map((s) => s.reps).join(", ")} × ${kgs[0]} kg` : `${sets.map((s) => s.reps).join(", ")} reps`;
  if (sets.every((s) => s.kg > 0)) return `${sets.map((s) => `${s.reps}×${s.kg}`).join(" · ")} kg`;
  return sets.map((s) => (s.kg > 0 ? `${s.reps} × ${s.kg} kg` : `${s.reps}`)).join(" · ");
}

/**
 * One card per exercise per day. Strength logs of the same exercise merge into one card
 * (each + Set is its own log underneath); cardio stays one card per log.
 * Card: { key, exerciseId, name, category, kind, date, sets, planned, volume, ids, calories, entry }
 * `planned[i]` is the target set i was logged against ({ reps, kg, i, n }), or null.
 */
export function groupLogs(entries) {
  const cards = [];
  const byKey = {};
  [...entries].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).forEach((e) => {
    if (e.kind !== "reps") {
      cards.push({ key: e.id, exerciseId: e.exerciseId, name: e.name, category: e.category, kind: e.kind, date: e.date, sets: [], planned: [], volume: 0, ids: [e.id], calories: Number(e.calories) || 0, entry: e });
      return;
    }
    const key = `${e.date}|${e.exerciseId}`;
    let card = byKey[key];
    if (!card) {
      card = byKey[key] = { key, exerciseId: e.exerciseId, name: e.name, category: e.category, kind: "reps", date: e.date, sets: [], planned: [], volume: 0, ids: [], calories: 0, entry: e };
      cards.push(card);
    }
    const s = entryStats(e);
    const logged = setsOf(e.amount);
    logged.forEach((x, i) => { if (x.reps > 0) { card.sets.push(x); card.planned.push(e.planned?.[i] ?? null); } });
    card.volume += s.volume;
    card.ids.push(e.id);
    card.calories += Number(e.calories) || 0;
  });
  return cards.reverse(); // newest first
}

const maxKg = (sets) => sets.reduce((m, s) => Math.max(m, s.kg), 0);
const totalReps = (sets) => sets.reduce((t, s) => t + s.reps, 0);

/** What this card did the last time (an earlier day): { date, sets, volume } or null. */
export function lastTime(allEntries, card) {
  const prior = allEntries.filter((e) => e.exerciseId === card.exerciseId && e.kind === "reps" && e.date < card.date);
  if (!prior.length) return null;
  const date = prior.map((e) => e.date).sort().pop();
  const [last] = groupLogs(prior.filter((e) => e.date === date));
  return { date, sets: last.sets, volume: last.volume, allTimeKg: Math.max(...prior.map((e) => entryStats(e).topKg)) };
}

/** Badge for a strength card: a weight record, a beat of last time, a match, or just the set count. */
export function progressFor(allEntries, card) {
  const plain = { type: "standard", text: `${card.sets.length} ${card.sets.length === 1 ? "set" : "sets"} logged` };
  if (card.kind !== "reps") return { type: "cardio", text: "" };
  const last = lastTime(allEntries, card);
  if (!last) return plain;
  const kg = maxKg(card.sets);
  if (kg > 0 && last.allTimeKg > 0 && kg > last.allTimeKg) return { type: "pr", text: `🏆 +${+(kg - last.allTimeKg).toFixed(1)} kg PR` };
  const weighted = kg > 0 || maxKg(last.sets) > 0;
  const now = weighted ? card.volume : totalReps(card.sets);
  const then = weighted ? last.volume : totalReps(last.sets);
  if (now > then) return { type: "beat", text: weighted ? `↑ +${Math.round(now - then).toLocaleString()} kg vs last` : `↑ +${now - then} reps vs last` };
  if (now === then) return { type: "match", text: "Matched last time" };
  return plain;
}

/** Last 7 days of sets per muscle group, and how long since it was trained. */
export function muscleWeek(entries, groups, today = new Date()) {
  const start = ymd(addDays(today, -6));
  const todayStr = ymd(today);
  return groups.map((g) => {
    const mine = entries.filter((e) => e.category === g && e.kind === "reps");
    const sets = mine.filter((e) => e.date >= start && e.date <= todayStr).reduce((t, e) => t + entryStats(e).sets, 0);
    const lastDate = mine.map((e) => e.date).filter((d) => d <= todayStr).sort().pop();
    const ago = lastDate ? Math.round((parseDate(todayStr) - parseDate(lastDate)) / 86400000) : null;
    return { key: g, sets, lastLabel: ago === null ? "—" : ago === 0 ? "Today" : `${ago}d ago` };
  });
}

/** Days in a row with exercise, counting back from today (or from yesterday while today is still empty). */
export function dayStreak(entries, today = new Date()) {
  const days = new Set(entries.map((e) => e.date));
  let d = today;
  if (!days.has(ymd(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(ymd(d))) { n += 1; d = addDays(d, -1); }
  return n;
}

/** "Push Day", "Pull Day", "Leg Day"… from the muscle groups trained, with the groups as the subtitle. */
export function sessionName(cards) {
  const order = ["chest", "back", "shoulders", "arms", "legs", "glutes", "other"];
  const cats = [...new Set(cards.map((c) => c.category))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const labels = { chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms", legs: "Legs", glutes: "Glutes", other: "Cardio" };
  const subtitle = cats.map((c) => labels[c] || c).join(" · ");
  const set = new Set(cats.filter((c) => c !== "other"));
  let title = "Workout";
  if (!cats.length) title = "Rest day";
  else if (!set.size) title = "Cardio day";
  else if ((set.has("legs") || set.has("glutes")) && (set.has("chest") || set.has("back"))) title = "Full body";
  else if ([...set].every((c) => c === "legs" || c === "glutes")) title = "Leg day";
  else if ([...set].every((c) => c === "back" || c === "arms") && set.has("back")) title = "Pull day";
  else if ([...set].every((c) => ["chest", "shoulders", "arms"].includes(c))) title = "Push day";
  return { title, subtitle };
}


/**
 * What to lift next for an exercise that was done from the plan, from how the last planned session went.
 * The weight of the plan's top set (the "weight you use now") goes up 2.5 kg once every planned set was
 * done at or above its target; otherwise it stays. null when there is no finished planned session to go on.
 * Pass only entries from before the session being planned, so a half-done session never moves the numbers.
 */
export function nextWorkingWeight(entries, exerciseId) {
  const r = lastPlannedResult(entries, exerciseId);
  if (!r) return null;
  const W = r.last.planned[r.n === 4 ? 2 : r.n - 1]?.kg;
  if (!W) return null;
  return { kg: r.hit ? W + 2.5 : W, up: r.hit, date: r.last.date };
}

/**
 * How the last fully-logged planned session of an exercise went: { hit, date } or null.
 * `hit`: every planned set was done at or above its target. Used for plans you edited yourself,
 * where each set has its own weight: all of them go up 2.5 kg after a clean session.
 */
export function lastPlannedResult(entries, exerciseId) {
  const last = groupLogs(entries.filter((e) => e.exerciseId === exerciseId && e.kind === "reps" && e.planned?.length))[0];
  if (!last) return null;
  const n = last.planned.find(Boolean)?.n;
  if (!n || last.planned.length < n) return null;
  const hit = last.planned.slice(0, n).every((p, i) => p && last.sets[i] && last.sets[i].reps >= p.reps && (!p.kg || last.sets[i].kg >= p.kg));
  return { hit, date: last.date, last, n };
}

/** Per body part, this Monday-to-Sunday week: { days, sets, volume } done so far. */
export function partWeek(entries, parts, today = new Date()) {
  const start = weekStart(today);
  const from = ymd(start), to = ymd(addDays(start, 6));
  return Object.fromEntries(parts.map((p) => {
    const mine = entries.filter((e) => e.category === p && e.kind === "reps" && e.date >= from && e.date <= to);
    const stats = mine.map(entryStats);
    return [p, {
      days: new Set(mine.map((e) => e.date)).size,
      sets: stats.reduce((t, x) => t + x.sets, 0),
      volume: Math.round(stats.reduce((t, x) => t + x.volume, 0)),
    }];
  }));
}

/**
 * Where a body part stands against its weekly sets: "done", "ontrack" or "behind" (with how many sets to go).
 * Behind means fewer sets than the share of the week gone by (Monday a seventh, Sunday all of it), less a set of slack.
 */
export function partStatus({ doneSets, plannedSets }, today = new Date()) {
  const toGo = Math.max(0, plannedSets - doneSets);
  if (!plannedSets) return { state: "none", toGo: 0 };
  if (!toGo) return { state: "done", toGo };
  const pace = (((today.getDay() + 6) % 7) + 1) / 7;
  return { state: doneSets < plannedSets * pace - 1 ? "behind" : "ontrack", toGo };
}


/**
 * The weight a person lifts now for about 10 reps, per body part, from their own log: the best set of the
 * last `weeks` weeks for that part's usual lifts, turned into the part's main lift and into a 10-rep weight.
 * null where nothing weighted was logged: those parts start light until they have a history.
 */
export function deriveBaseWeights(entries, today = new Date(), weeks = 8) {
  const from = ymd(addDays(today, -7 * weeks));
  const to = ymd(today);
  const out = Object.fromEntries(PARTS.map((p) => [p, null]));
  entries.forEach((e) => {
    if (e.kind !== "reps" || e.date < from || e.date > to) return;
    // The same exercise ratios the plans use (planFix.js), so a logged pushdown and a planned one agree.
    const r = ratioOf(e.exerciseId);
    if (!r) return;
    const { part, ratio } = r;
    setsOf(e.amount).forEach((x) => {
      if (!(x.kg > 0) || x.reps < 1 || x.reps > 12) return;
      const ten = epley(x.kg, x.reps) / ratio / (1 + 10 / 30); // main-lift 1RM, then what that is for 10 reps
      const rounded = Math.max(2.5, Math.round(ten / 2.5) * 2.5);
      if (rounded > (out[part] || 0)) out[part] = rounded;
    });
  });
  return out;
}
