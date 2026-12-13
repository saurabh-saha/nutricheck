// Exercises the user adds by name. The AI says whether a typed name is one we already have
// or a new one, and which body part it works; the numbers are cleaned here so a wrong
// guess can't produce nonsense calories. Shared by the server and the app.
import { CATEGORIES, registerExercise } from "./exercises.js";
import { safeSetItem } from "./safeStorage.js";

const GROUPS = CATEGORIES.map((c) => c.key); // chest, back, shoulders, arms, legs, glutes, other
const clamp = (n, lo, hi, fallback) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Number(n))) : fallback);
const tidy = (v, max) => String(v ?? "").replace(/["`\\<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The AI's answer -> { match: id } for an exercise we have, or { match: null, exercise: {...} } for a new one.
 * `knownIds` are the ids it was allowed to match to.
 */
export function sanitizeAiExercise(parsed, knownIds = []) {
  const p = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  if (!p) return null;
  if (typeof p.match === "string" && knownIds.includes(p.match)) return { match: p.match };
  const name = titleCase(tidy(p.name, 60));
  if (name.length < 2) return null;
  // Core work (woodchoppers, crunches) is filed under "other" but is still counted in sets and reps.
  const core = p.category === "core";
  const category = core ? "other" : GROUPS.includes(p.category) ? p.category : "other";
  // The AI's kind decides how it is counted; only a missing or unclear kind falls back to the category
  // (cardio and sport are timed, a body part is lifted).
  const known = core || GROUPS.includes(p.category); // an unrecognised group can't be trusted to be lifting: timed
  const kind = !known || p.kind === "time" ? "time" : p.kind === "reps" ? "reps" : category === "other" ? "time" : "reps";
  if (kind === "reps") {
    return { match: null, exercise: { name, category, kind, met: clamp(p.met, 2.5, 8, 4), secPerRep: clamp(p.secPerRep, 1.5, 5, 3) } };
  }
  const m = Array.isArray(p.met) ? p.met : [];
  const light = clamp(m[0], 1.8, 12, 3), mid = clamp(m[1], light, 13, light + 1.5), hard = clamp(m[2], mid, 14, mid + 1.5);
  return { match: null, exercise: { name, category, kind, met: [light, mid, hard] } };
}

/** A usable exercise object (same shape as the built-in ones) from a cleaned AI exercise. */
export function makeCustomExercise({ name, category, kind, met, secPerRep }) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "exercise";
  const timed = kind === "time"; // cardio and sport are minutes; a rep exercise (even core) stays sets x reps x kg
  const base = { id: `custom-${slug}`, name, category, kind: timed ? "time" : "reps", custom: true };
  if (timed) {
    const m = Array.isArray(met) ? met : [Math.max(1.8, Number(met) - 1 || 3), Number(met) || 4, (Number(met) || 4) + 1.5];
    return { ...base, met: m, defaults: { minutes: 30 } };
  }
  return { ...base, met: Array.isArray(met) ? met[1] : Number(met) || 4, secPerRep: Number(secPerRep) || 3, defaults: { sets: 3, reps: 12 } };
}

const KEY = "nutricheck-custom-exercises";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };

/** Remember a custom exercise on this device and make it available right away. */
export function saveCustomExercise(exercise) {
  registerExercise(exercise);
  try {
    safeSetItem(KEY, JSON.stringify([...read().filter((e) => e.id !== exercise.id), exercise]));
  } catch { /* private mode: it still works for this visit */ }
}

/** Load the device's custom exercises, plus any a log carries (so another device understands them). */
export function loadCustomExercises(entries = []) {
  read().forEach(registerExercise);
  entries.forEach((e) => { if (e?.def?.id) registerExercise(e.def); });
}
