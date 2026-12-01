// The rules every gym plan must pass before we show it. Where each comes from: docs/gym-planner/research.md.
// Plans are checked in their stored form: { sessions: [{ name, exercises: [{ id, sets: [{ reps, kg }] }] }] }.
import { exerciseById } from "./exercises.js";

const PARTS = ["chest", "back", "shoulders", "arms", "legs", "glutes"];
const UPPER = ["chest", "back", "shoulders", "arms"];
const LOWER = ["legs", "glutes"];
const LABEL = { chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms", legs: "Legs", glutes: "Glutes" };

// The muscle each exercise mainly trains (the per-session ceiling is per muscle, not per body part).
const MUSCLE_OF = {
  biceps: ["curl", "hammer", "conc-curl"],
  triceps: ["pushdown", "skull", "oh-tri", "tri-dip", "close-pushup"],
  quads: ["squat", "goblet", "leg-press", "leg-ext", "lunge", "walk-lunge", "bulgarian", "step-up", "jump-squat", "box-jump", "wall-sit"],
  hamstrings: ["rdl", "leg-curl"],
  calves: ["calf"],
};
export function muscleOf(id) {
  if (CORE.includes(id)) return "core";
  for (const [m, ids] of Object.entries(MUSCLE_OF)) if (ids.includes(id)) return m;
  const c = exerciseById(id)?.category;
  return c === "shoulders" ? "delts" : c;
}

export const KNEE = MUSCLE_OF.quads;
export const HAMSTRING = MUSCLE_OF.hamstrings;
export const VERTICAL_PULL = ["lat-pull", "pullup", "chinup"];
export const ROW = ["cable-row", "bent-row", "db-row"];
export const LATERAL = ["lateral", "cable-lateral"];

// Versions of one movement: a week uses one of them (the same exercise on two days is fine).
export const VARIANTS = [
  ["hip-thrust", "hip-thrust-machine", "glute-bridge", "single-bridge", "frog-pump"],
  ["leg-press", "leg-press-glute"],
  ["shoulder-press", "ohp", "arnold"],
  ["rear-delt", "reverse-pec"],
  ["chest-press", "bench"],
  ["lateral", "cable-lateral"],
  ["fly", "pec-deck", "cable-cross"],
  ["squat", "goblet"],
  ["lunge", "walk-lunge"],
  ["curl", "conc-curl"],
  ["pullup", "chinup"],
];
export const variantGroup = (id) => VARIANTS.find((g) => g.includes(id)) || null;

/** The day limits for a chosen number of exercises a day (4-6): at most that many, and at most 4 sets each. */
export const PER_DAY = [4, 5, 6];
export const limitsFor = (perDay = 6) => {
  const n = PER_DAY.includes(perDay) ? perDay : 6;
  return { dayExercises: [4, n], exerciseSets: [3, 4], daySets: [10, Math.min(20, n * 4)], muscleDay: 10 };
};
export const LIMITS = limitsFor(6);
// Big lifts that can climb in weight set to set (a pyramid). Small dumbbell moves stay straight sets.
// Multi-joint lifts: they go before single-joint (isolation) moves in a day (ACSM).
export const COMPOUND = ["chest-press", "bench", "bench-incline", "pushup", "chest-dip", "lat-pull", "pullup", "chinup", "cable-row", "bent-row", "db-row", "deadlift",
  "shoulder-press", "ohp", "arnold", "tri-dip", "leg-press", "leg-press-glute", "squat", "goblet", "lunge", "walk-lunge", "bulgarian", "step-up", "rdl", "hip-thrust-machine", "hip-thrust", "sumo", "good-morning"];
export const PYRAMID_LIFTS = ["chest-press", "bench", "bench-incline", "lat-pull", "cable-row", "bent-row", "shoulder-press", "ohp", "leg-press", "squat", "hip-thrust-machine", "hip-thrust", "rdl", "deadlift"];

/** Days a week we make plans for, by level. 0 means no gym plan. */
export const DAYS_BY_LEVEL = { new: [2, 4], some: [2, 5], regular: [2, 6] };
export const daysAllowed = (level, n) => {
  const [lo, hi] = DAYS_BY_LEVEL[level] || DAYS_BY_LEVEL.some;
  return n >= lo && n <= hi;
};
export const maxDaysFor = (level) => (DAYS_BY_LEVEL[level] || DAYS_BY_LEVEL.some)[1];

const RANGES = {
  new: { balanced: [6, 14], focus: [8, 16], other: [4, 12] },
  some: { balanced: [8, 16], focus: [10, 18], other: [6, 14] },
  regular: { balanced: [10, 18], focus: [10, 20], other: [6, 14] },
};
/** The weekly sets range for a body part: [min, max]. */
export function weekRange({ level = "some", focus = "balanced", perWeek = 4 }, part) {
  const r = RANGES[level] || RANGES.some;
  const emph = focus === "upper" ? UPPER : focus === "lower" ? LOWER : [];
  const role = focus === "balanced" ? "balanced" : emph.includes(part) ? "focus" : "other";
  let [lo, hi] = r[role];
  if (perWeek <= 2) lo = role === "focus" ? 6 : 3;
  if (part === "legs" || part === "arms") hi = Math.round(hi * 1.5);
  return [lo, hi];
}

const PART_ORDER = PARTS;
/** A day's name from the body parts in it. */
export function nameFor(parts) {
  const set = PART_ORDER.filter((p) => parts.includes(p));
  if (!set.length) return "Workout";
  if (set.length === 1) return LABEL[set[0]];
  if (set.length >= 4) return set.every((p) => UPPER.includes(p)) ? "Upper body" : "Full body";
  const names = set.map((p, i) => (i ? LABEL[p].toLowerCase() : LABEL[p]));
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

// Core moves sit under "other" in the exercise list; the planner treats them as their own part, "core".
export const CORE = ["leg-raise", "crunch", "russian", "bicycle"];
export const CALF = ["calf"];
// The week: which weekdays to train for each number of days. Rest days fall between sessions where they can.
export const WEEKDAYS = { 2: ["Mon", "Thu"], 3: ["Mon", "Wed", "Fri"], 4: ["Mon", "Tue", "Thu", "Fri"], 5: ["Mon", "Tue", "Wed", "Fri", "Sat"], 6: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const DAY_INDEX = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
/** Pairs of workouts (by position) that fall on back-to-back days, including Sunday into Monday. */
export function backToBack(perWeek) {
  const days = WEEKDAYS[perWeek] || [];
  const out = [];
  days.forEach((d, i) => days.forEach((e, j) => { if (i !== j && (DAY_INDEX[e] - DAY_INDEX[d] + 7) % 7 === 1) out.push([i, j]); }));
  return out;
}
/** Muscles a day trains hard enough to need rest after: 3+ sets. */
export const hardMuscles = (session) => {
  const by = {};
  (session.exercises || []).forEach((e) => { const m = muscleOf(e.id); by[m] = (by[m] || 0) + e.sets.length; });
  return Object.keys(by).filter((m) => by[m] >= 3 && m !== "core" && m !== "calves");
};

export const partOf = (id) => { if (CORE.includes(id)) return "core"; const c = exerciseById(id)?.category; return PARTS.includes(c) ? c : null; };
const setsIn = (exercises, test) => exercises.filter((e) => test(e.id)).reduce((t, e) => t + e.sets.length, 0);

/**
 * Every rule, over one plan. -> [{ code, msg }] (empty when the plan is good).
 * answers: { perWeek, level, focus, perDay } (perDay: the most exercises a day, 4-6; default 6)
 */
export function checkPlan(stored, { perWeek, level = "some", focus = "balanced", perDay = 6, requireWeights = false } = {}) {
  const issues = [];
  const add = (code, msg) => issues.push({ code, msg });
  const sessions = stored?.sessions || [];
  const all = sessions.flatMap((s) => s.exercises || []);
  const L = limitsFor(perDay);
  const [dLo, dHi] = L.dayExercises, [sLo, sHi] = L.exerciseSets, [tLo, tHi] = L.daySets;

  if (!daysAllowed(level, perWeek)) add("DAYS_ALLOWED", `${perWeek} days isn't offered for this level`);
  if (sessions.length !== perWeek) add("DAYS", `${sessions.length} workouts for ${perWeek} days`);

  sessions.forEach((s, i) => {
    const day = `Day ${i + 1}`;
    const ex = s.exercises || [];
    if (ex.length < dLo || ex.length > dHi) add("DAY_EXERCISES", `${day}: ${ex.length} exercises`);
    ex.forEach((e) => {
      if (!exerciseById(e.id) || !partOf(e.id)) add("UNKNOWN", `${day}: unknown exercise ${e.id}`);
      if (e.sets.length < sLo || e.sets.length > sHi) add("EXERCISE_SETS", `${day}: ${e.id} has ${e.sets.length} sets`);
      e.sets.forEach((x) => {
        if (!(x.reps >= 1 && x.reps <= 30)) add("REPS", `${day}: ${e.id} reps ${x.reps}`);
        if (x.kg !== null && x.kg !== undefined && !(x.kg >= 0 && x.kg <= 300)) add("WEIGHT", `${day}: ${e.id} kg ${x.kg}`);
        else if (x.kg > 0 && Math.abs(x.kg / 2.5 - Math.round(x.kg / 2.5)) > 1e-9) add("WEIGHT_STEP", `${day}: ${e.id} at ${x.kg} kg isn't a 2.5 kg step`);
      });
      // A pyramid (reps falling set to set) only on a big lift, and the weight must go up with it.
      const pyr = e.sets.some((x) => x.reps !== e.sets[0].reps);
      if (pyr) {
        if (!PYRAMID_LIFTS.includes(e.id)) add("PYRAMID", `${day}: ${e.id} as a pyramid`);
        const kgs = e.sets.map((x) => x.kg);
        if (kgs.every((k) => k > 0) && !kgs.every((k, j) => j === 0 || k > kgs[j - 1])) add("PYRAMID", `${day}: ${e.id} weight doesn't climb (${kgs.join(", ")})`);
      }
    });
    const total = ex.reduce((t, e) => t + e.sets.length, 0);
    if (total < tLo || total > tHi) add("DAY_SETS", `${day}: ${total} sets`);
    const byMuscle = {};
    ex.forEach((e) => { const m = muscleOf(e.id); byMuscle[m] = (byMuscle[m] || 0) + e.sets.length; });
    Object.entries(byMuscle).forEach(([m, n]) => { if (n > L.muscleDay) add("MUSCLE_DAY_SETS", `${day}: ${n} sets of ${m}`); });
    const ids = ex.map((e) => e.id);
    if (new Set(ids).size !== ids.length) add("REPEAT_DAY", `${day}: an exercise twice`);
    const firstIso = ids.findIndex((id) => !COMPOUND.includes(id));
    if (firstIso >= 0 && ids.slice(firstIso).some((id) => COMPOUND.includes(id))) add("ORDER", `${day}: a big lift comes after an isolation move`);
    const parts = [...new Set(ids.map(partOf).filter((p) => p && p !== "core"))];
    const base = nameFor(parts);
    if (!(s.name === base || new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} [A-Z]$`).test(s.name))) add("NAMES", `${day}: "${s.name}" should be "${base}"`);
  });

  // The week.
  const week = Object.fromEntries(PARTS.map((p) => [p, setsIn(all, (id) => partOf(id) === p)]));
  PARTS.forEach((p) => {
    const [lo, hi] = weekRange({ level, focus, perWeek }, p);
    if (week[p] < lo || week[p] > hi) add("WEEK_SETS", `${LABEL[p]}: ${week[p]} sets a week (want ${lo}-${hi})`);
  });
  if (focus !== "balanced") {
    const emph = focus === "upper" ? UPPER : LOWER, rest = PARTS.filter((p) => !emph.includes(p));
    const avg = (ps) => ps.reduce((t, p) => t + week[p], 0) / ps.length;
    // Clearly more, not just a little: focus parts average at least a quarter more sets than the rest.
    if (!(avg(emph) >= 1.25 * avg(rest))) add("FOCUS", `focus parts average ${avg(emph).toFixed(1)} sets vs ${avg(rest).toFixed(1)} for the rest`);
    // Growing a body part means training it at least twice a week (when there are 3+ days).
    if (perWeek >= 3) emph.forEach((p) => {
      const days = sessions.filter((s) => (s.exercises || []).some((e) => partOf(e.id) === p)).length;
      if (days < 2) add("FREQUENCY", `${LABEL[p]} is trained on ${days} day${days === 1 ? "" : "s"}; growing it needs 2`);
    });
  }
  const has = (ids) => all.some((e) => ids.includes(e.id));
  if (week.legs > 0 && !(has(KNEE) && has(HAMSTRING))) add("LEGS_COVERAGE", "legs need a knee and a hamstring exercise");
  if (week.back >= 6 && !(has(VERTICAL_PULL) && has(ROW))) add("BACK_COVERAGE", "back needs a pulldown or pull-up and a row");
  if (week.shoulders >= 6 && !has(LATERAL)) add("SHOULDER_COVERAGE", "shoulders need a lateral raise");
  if (week.back < week.chest - 2) add("BALANCE", `back ${week.back} sets vs chest ${week.chest}`);
  VARIANTS.forEach((g) => {
    const used = [...new Set(all.map((e) => e.id).filter((id) => g.includes(id)))];
    if (used.length > 1) add("VARIANT_WEEK", `${used.join(" and ")} are the same movement`);
  });
  // Rest: the same muscle isn't trained hard on back-to-back days (ACSM: 48 hours). Core and calves recover fast.
  backToBack(perWeek).forEach(([i, j]) => {
    if (!sessions[i] || !sessions[j]) return;
    const both = hardMuscles(sessions[i]).filter((m) => hardMuscles(sessions[j]).includes(m));
    if (both.length) add("REST", `${WEEKDAYS[perWeek][i]} and ${WEEKDAYS[perWeek][j]} both train ${both.join(", ")}`);
  });
  // Core and calves: with room for 5+ exercises a day, core twice a week and calves once (when legs are trained).
  // (Core on 2 days with 4+ days a week, on 1 day with 2-3; calves with 3+ days.)
  if (perDay >= 5) {
    const coreDays = sessions.filter((s) => (s.exercises || []).some((e) => CORE.includes(e.id))).length;
    const coreNeed = perWeek >= 4 ? 2 : 1;
    if (coreDays < coreNeed) add("CORE", `core on ${coreDays} day${coreDays === 1 ? "" : "s"}; needs ${coreNeed}`);
    if (perWeek >= 3 && week.legs > 0 && !has(CALF)) add("CALVES", "no calf raises");
  }
  // Starting weights: when we know them, every lift has one (bodyweight moves have 0).
  if (requireWeights) all.forEach((e) => { if (e.sets.some((x) => !(x.kg >= 0) || x.kg === null)) add("WEIGHTS", `${e.id} has no starting weight`); });
  return issues;
}
