// Builds one extra training day for a muscle, by search: the AI only says which muscle; the planner's own rules decide the exercises.
// Existing days stay exactly as they are. Pure.
import { EXERCISES } from "./exercises.js";
import { COMPOUND, CORE, CALF, PYRAMID_LIFTS, daysAllowed, partOf } from "./planRules.js";
import { checkPlanChange } from "./askPlanEdit.js";

// Standard gym lifts first (the ones the planner pyramids), then other compounds, then the rest; bodyweight fillers and plyometrics last.
const WEAK = ["superman", "jump-squat", "box-jump", "wall-sit", "pushup-incline", "pushup", "glute-bridge", "frog-pump", "single-bridge", "crunch", "bicycle", "russian"];
const rank = (id, have) => (have.has(id) ? 0 : PYRAMID_LIFTS.includes(id) ? 1 : COMPOUND.includes(id) ? 2 : WEAK.includes(id) ? 4 : 3);
const REPS = EXERCISES.filter((e) => e.kind === "reps").map((e) => e.id);
export const DAY_PARTS = ["chest", "back", "shoulders", "arms", "legs", "glutes"];

const order = (ids) => [...ids.filter((id) => COMPOUND.includes(id)), ...ids.filter((id) => !COMPOUND.includes(id))];
const asDay = (ids, first = 4) => ids.map((id, k) => ({ id, sets: k === 0 ? first : 3, reps: COMPOUND.includes(id) ? 10 : 12, kg: null }));

/**
 * -> { day: [{ id, sets, reps, kg }], plan, at, name } when one fits, else { why: [messages] } (the fewest rules broken by the closest try), or null for an unknown focus. `answers` are the plan settings (perWeek is the CURRENT days a week).
 * focus: a body part (chest, back, shoulders, arms, legs, glutes).
 */
export function buildExtraDay(stored, answers, focus, today = new Date(), maxChecks = 8000, changes = []) {
  if (!DAY_PARTS.includes(focus)) return null;
  // The level's days-a-week limit comes first: when one more day is never allowed, there is nothing to search.
  const next = (answers?.perWeek || 0) + 1;
  if (!daysAllowed(answers?.level || "some", next)) return { why: [`${next} days a week isn't offered for this level`] };
  const memoKey = JSON.stringify([stored, answers, focus, changes]);
  if (MEMO.has(memoKey)) return MEMO.get(memoKey);
  const result = search(stored, answers, focus, today, maxChecks, changes);
  if (MEMO.size > 20) MEMO.clear();
  MEMO.set(memoKey, result);
  return result;
}
const MEMO = new Map();

function search(stored, answers, focus, today, maxChecks, changes) {
  const have = new Set((stored?.sessions || []).flatMap((d) => (d.exercises || []).map((e) => e.id)));
  const byRank = (a, b) => rank(a, have) - rank(b, have);
  const mine = REPS.filter((id) => partOf(id) === focus).sort(byRank).slice(0, 8);
  const others = REPS.filter((id) => partOf(id) && partOf(id) !== focus && partOf(id) !== "core" && !CALF.includes(id)).sort(byRank).slice(0, 24);
  const core = CORE.filter((id) => REPS.includes(id)).sort(byRank);
  const perDay = answers?.perDay || 6;
  // Candidates: 1-2 exercises for the focus, then 1-2 of another body part, plus core (the plan wants it on 2 days) and nothing else.
  const focusSets = [];
  // Two exercises for the focus first (so the day is really about it), then one.
  mine.forEach((a, i) => mine.forEach((b, j) => { if (j > i) focusSets.push([a, b]); }));
  mine.forEach((a) => focusSets.push([a]));
  const rest = [[]];
  others.forEach((a, i) => { rest.push([a]); others.forEach((b, j) => { if (j > i) rest.push([a, b]); }); });
  let checks = 0, best = null; // best: the closest miss
  for (const f of focusSets) {
    for (const r of rest) {
      for (const c of [null, ...core]) {
        const ids = order([...f, ...r, ...(c ? [c] : [])]);
        if (ids.length < 4 || ids.length > Math.min(5, perDay)) continue;
        for (const first of [4, 3]) {
        if (++checks > maxChecks) return { why: best?.added || [] };
        const day = asDay(ids, first);
        const res = checkPlanChange(stored, changes, answers, today, day);
        if (res.ok) {
          const at = res.plan.sessions ? res.plan.sessions.findIndex((s) => s.exercises.length === day.length && s.exercises.every((e, k) => e.id === day[k].id)) : -1;
          return { day, plan: res.plan, at, name: res.plan.sessions[at]?.name || null };
        }
        if (!best || res.added.length < best.added.length) best = res;
        }
      }
    }
  }
  return { why: best?.added || [] };
}
