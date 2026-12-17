// A plan change the person agreed to in the chat, applied to the plan as it is stored ({ sessions, weeks?, start?, edited? }). Pure.
// changes: [{ session, id, sets, reps?, kg? }]: that exercise (added if the day lacks it) ends up with `sets` sets; { session, id, remove: true } takes it out.
import { planEdit, planWeeks, weekIndexFor, withWeek } from "./gymPlan.js";

export function applyPlanChanges(stored, changes, today = new Date()) {
  const week = weekIndexFor(stored, today);
  let plan = { sessions: planWeeks(stored)[week].sessions };
  const done = [];
  for (const c of changes || []) {
    const named = String(c.session || "").trim().toLowerCase();
    let si = plan.sessions.findIndex((s) => s.name.toLowerCase() === named);
    if (si < 0) si = plan.sessions.findIndex((s) => s.exercises.some((e) => e.id === c.id)); // the day that already has it
    if (si < 0) continue; // an unknown day is not guessed
    let ej = plan.sessions[si].exercises.findIndex((e) => e.id === c.id);
    if (c.remove) {
      if (ej < 0) continue;
      plan = planEdit.removeExercise(plan, si, ej);
      done.push({ session: plan.sessions[si].name, id: c.id, sets: 0 });
      continue;
    }
    const fresh = ej < 0;
    if (fresh) { plan = planEdit.addExercise(plan, si, c.id); ej = plan.sessions[si].exercises.length - 1; }
    const cur = plan.sessions[si].exercises[ej].sets;
    const last = cur[cur.length - 1] || { reps: 10, kg: null };
    const reps = Number(c.reps) > 0 ? Number(c.reps) : last.reps;
    const kg = Number(c.kg) > 0 ? Number(c.kg) : last.kg ?? null;
    const sets = Array.from({ length: Math.min(8, Math.max(1, Number(c.sets) || cur.length)) }, (_, k) => (cur[k] && !fresh ? { ...cur[k] } : { reps, kg }));
    plan = planEdit.setSets(plan, si, ej, sets);
    done.push({ session: plan.sessions[si].name, id: c.id, sets: sets.length });
  }
  return { plan: { ...withWeek(stored, week, plan.sessions), edited: true }, done };
}

import { checkPlan, nameFor, partOf } from "./planRules.js";

const keyOf = (i) => `${i.code}|${i.msg.replace(/\d+/g, "#").replace(/\bdays\b/g, "day")}`;

const baseName = (day) => nameFor([...new Set((day.exercises || []).map((e) => partOf(e.id)).filter((p) => p && p !== "core"))]);
const nameOk = (day) => { const b = baseName(day); return day.name === b || new RegExp(`^${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} [A-Z]$`).test(day.name); };

/** Days are named for what they train, like the planner does (two with the same name are A and B). Only when a name no longer fits. */
export function renamedDays(sessions) {
  if (sessions.every(nameOk)) return sessions;
  const names = sessions.map(baseName), total = {}, seen = {};
  names.forEach((n) => { total[n] = (total[n] || 0) + 1; });
  return sessions.map((s, i) => { seen[names[i]] = (seen[names[i]] || 0) + 1; return { ...s, name: total[names[i]] > 1 ? `${names[i]} ${String.fromCharCode(64 + seen[names[i]])}` : names[i] }; });
}
const renamedPlan = (plan) => { const weeks = planWeeks(plan).map((w) => ({ ...w, sessions: renamedDays(w.sessions) })); return { ...plan, sessions: weeks[0].sessions, ...(weeks.length > 1 ? { weeks } : {}) }; };

/** A stored plan with one more training day (the same one in every week of a multi-week plan). exercises: [{ id, sets, reps?, kg? }]. */
export function withNewDay(stored, exercises, at = null) {
  const day = (list) => {
    const parts = [...new Set(list.map((e) => partOf(e.id)).filter((p) => p && p !== "core"))];
    return { name: nameFor(parts), exercises: list.map((e) => ({ id: e.id, sets: Array.from({ length: Math.min(8, Math.max(1, Math.round(Number(e.sets)) || 3)) }, () => ({ reps: Number(e.reps) > 0 ? Number(e.reps) : 10, kg: Number(e.kg) > 0 ? Number(e.kg) : null })) })) };
  };
  const added = day(exercises || []);
  const weeks = planWeeks(stored).map((w) => ({ ...w, sessions: at === null || at >= w.sessions.length ? [...w.sessions, added] : [...w.sessions.slice(0, at), added, ...w.sessions.slice(at)] }));
  return { ...stored, sessions: weeks[0].sessions, ...(weeks.length > 1 ? { weeks } : {}), edited: true };
}

/**
 * Would this change keep the plan inside the planner's own rules (src/utils/planRules.js)?
 * Only problems the change itself adds count; a plan that was already outside a rule is not blamed on it.
 * answers: { perWeek, level, focus, perDay }. addDay: exercises for one more training day (perWeek is then one more).
 * -> { ok, plan, done, added: [messages] }
 */
export function checkPlanChange(stored, changes, answers, today = new Date(), addDay = null) {
  const applied = applyPlanChanges(stored, changes, today);
  const extra = Array.isArray(addDay) && addDay.length > 0;
  const rules = extra ? { ...answers, perWeek: (answers?.perWeek || 0) + 1 } : answers;
  const idx = weekIndexFor(stored, today);
  const old = planWeeks(stored)[idx].sessions;
  const before = new Set(checkPlan({ sessions: old }, answers).map(keyOf));
  const judge = (raw) => {
    const plan = renamedPlan(raw);
    const week = planWeeks(plan)[weekIndexFor(plan, today)];
    const added = checkPlan({ sessions: week.sessions }, rules).filter((i) => !before.has(keyOf(i))).map((i) => i.msg);
    const exs = (list) => JSON.stringify(list.map((d) => d.exercises));
    const changed = exs(week.sessions) !== exs(old);
    return { ok: changed && applied.done.length === (changes || []).length && (applied.done.length > 0 || extra) && !added.length, plan, done: applied.done, added, changed };
  };
  if (!extra) return judge(applied.plan);
  // A new day can go on any slot of the week: take the first that keeps every rule (rest days between hard days are one of them).
  const n = planWeeks(applied.plan)[weekIndexFor(applied.plan, today)].sessions.length;
  let first = null;
  for (let at = n; at >= 0; at--) {
    const r = judge(withNewDay(applied.plan, addDay, at));
    first = first || r;
    if (r.ok) return r;
  }
  return first;
}

/** What the saved plan already breaks in the planner's rules: [messages], so a fix can come first. */
export const planProblems = (stored, answers, today = new Date()) =>
  checkPlan({ sessions: planWeeks(stored)[weekIndexFor(stored, today)].sessions }, answers).map((i) => i.msg);
