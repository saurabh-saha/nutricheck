// A gym plan written by the AI. The AI is told the person's goal, level, days, current weights and
// current plan, and may only use exercises from our list. Whatever comes back is checked here
// (known exercises, at most 6 a day and 4 sets each, sane reps and weights) before it fills the profile.
// Shared by the server and the app.
import { PARTS } from "./gymPlan.js";

export const AI_MAX_EXERCISES = 6;
export const AI_MAX_SETS = 4;

const clamp = (n, lo, hi, fallback) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Number(n))) : fallback);
const tidy = (v, max) => String(v ?? "").replace(/["`\\<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

// A set can come as [reps, kg] or { reps, kg }.
const toSet = (x) => {
  const reps = Array.isArray(x) ? x[0] : x?.reps;
  const kg = Array.isArray(x) ? x[1] : x?.kg;
  const r = Math.round(clamp(reps, 1, 30, NaN));
  if (!Number.isFinite(r)) return null;
  const w = kg === null || kg === undefined || kg === "" ? null : clamp(kg, 0, 300, null);
  return { reps: r, kg: w === null ? null : Math.round(w * 2) / 2 };
};

/**
 * The AI's answer for one week -> { note, perWeek, parts: { part: { days } }, sessions } or null.
 * `knownIds`: the exercises it was allowed to use.
 */
export function sanitizeAiPlan(parsed, knownIds = []) {
  const p = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  if (!p || !Array.isArray(p.sessions)) return null;
  const known = new Set(knownIds);
  const sessions = p.sessions.slice(0, 7).map((s, i) => {
    const seen = new Set();
    const exercises = (Array.isArray(s?.exercises) ? s.exercises : []).map((e) => {
      const id = tidy(e?.id, 40);
      if (!known.has(id) || seen.has(id)) return null;
      const sets = (Array.isArray(e?.sets) ? e.sets : []).map(toSet).filter(Boolean).slice(0, AI_MAX_SETS);
      if (!sets.length) return null;
      seen.add(id);
      return { id, sets };
    }).filter(Boolean).slice(0, AI_MAX_EXERCISES);
    return { name: tidy(s?.name, 40) || `Day ${i + 1}`, exercises };
  }).filter((s) => s.exercises.length);
  if (!sessions.length) return null;

  const parts = {};
  PARTS.forEach((part) => {
    const d = p.parts?.[part]?.days ?? p.parts?.[part];
    parts[part] = { days: Math.round(clamp(d, 0, Math.min(4, sessions.length), 0)) };
  });
  return { note: tidy(p.note, 240), perWeek: Math.round(clamp(p.perWeek, 1, 7, sessions.length)), parts, sessions };
}
