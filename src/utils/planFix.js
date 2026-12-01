// Making plans pass the rules in planRules.js: our own plan for any allowed answers (templatePlan), and
// repairs to a plan the AI wrote (repairPlan). Research and rules: docs/gym-planner/research.md.
import { exerciseById, setsOf } from "./exercises.js";
import {
  checkPlan, nameFor, partOf, muscleOf, variantGroup, weekRange, daysAllowed,
  limitsFor, PYRAMID_LIFTS, COMPOUND, CORE, CALF, backToBack, hardMuscles, KNEE, HAMSTRING, VERTICAL_PULL, ROW, LATERAL,
} from "./planRules.js";

const PARTS = ["chest", "back", "shoulders", "arms", "legs", "glutes"];
const UPPER = ["chest", "back", "shoulders", "arms"];
const LOWER = ["legs", "glutes"];
const round25 = (n) => Math.round(n / 2.5) * 2.5;

// Starting weight: a share of the weight the person uses on the body part's main lift. 0 = bodyweight.
// Main lifts: chest press, lat pulldown, shoulder press, bicep curl, leg press, hip thrust machine. Dumbbells per hand.
const RATIO = {
  "chest-press": 1, bench: 1.1, "bench-incline": 0.35, fly: 0.2, "pec-deck": 0.5, "cable-cross": 0.25, pushup: 0,
  "lat-pull": 1, "cable-row": 0.9, "bent-row": 0.8, "db-row": 0.4, pullup: 0, chinup: 0, "face-pull": 0.3, "back-ext": 0,
  "shoulder-press": 1, ohp: 1.1, lateral: 0.2, "rear-delt": 0.15, "reverse-pec": 0.4, "front-raise": 0.2,
  // Arms are measured by the dumbbell curl (per hand); cable and bar moves use both hands, so they are heavier.
  curl: 1, hammer: 1, "conc-curl": 0.9, pushdown: 2.5, skull: 1.5, "oh-tri": 1.3,
  "leg-press": 1, squat: 0.55, goblet: 0.25, "leg-ext": 0.35, "leg-curl": 0.3, rdl: 0.5, lunge: 0.2, bulgarian: 0.2, calf: 0.6, "step-up": 0.2,
  "leg-raise": 0, crunch: 0, russian: 0, bicycle: 0,
  "hip-thrust-machine": 1, "hip-thrust": 1, "glute-bridge": 0.8, "hip-abduction": 0.8, "cable-kickback": 0.2, "leg-press-glute": 0.7,
};
/** How an exercise compares to its body part's main lift: { part, ratio } (ratio > 0), or null for bodyweight/unknown. */
export function ratioOf(id) {
  const part = partOf(id), r = RATIO[id];
  return part && PARTS.includes(part) && r > 0 ? { part, ratio: r } : null;
}
const MAIN = { chest: "chest-press", back: "lat-pull", shoulders: "shoulder-press", arms: "curl", legs: "leg-press", glutes: "hip-thrust-machine" };
const HIGH_REPS = new Set(["lateral", "calf", "face-pull", "rear-delt", "reverse-pec", "hip-abduction", "cable-kickback", ...CORE]);

// What to add when a body part needs more, best first.
const CANDIDATES = {
  chest: ["chest-press", "bench-incline", "fly", "pushup"],
  back: ["lat-pull", "cable-row", "db-row", "bent-row", "face-pull", "pullup"],
  shoulders: ["shoulder-press", "lateral", "reverse-pec", "front-raise"],
  arms: ["curl", "pushdown", "hammer", "skull", "oh-tri"],
  legs: ["leg-press", "rdl", "leg-curl", "squat", "leg-ext", "bulgarian", "calf", "lunge"],
  glutes: ["hip-thrust-machine", "hip-abduction", "cable-kickback", "leg-press-glute"],
};

// kg: { part: main-lift weight, exact?: { exerciseId: weight you logged }, cap?: { part: most we'd suggest for the main lift } }.
const weightFor = (id, kg = {}) => {
  if (CORE.includes(id)) return 0;
  const p = partOf(id), r = RATIO[id], base = Number(kg[p]) > 0 ? Number(kg[p]) : null;
  if (r === 0) return 0;
  // You logged this exercise: its own weight beats any estimate.
  if (Number(kg.exact?.[id]) > 0) return Number(kg.exact[id]);
  if (!base || !r) return null;
  // Scaled from another lift: never more than a strong regular lifter of your body weight would start with.
  const derived = base * r;
  const cap = Number(kg.cap?.[p]) > 0 && id !== MAIN[p] ? kg.cap[p] * r : Infinity;
  return Math.max(2.5, round25(Math.min(derived, cap)));
};
const repsFor = (id) => (HIGH_REPS.has(id) ? 15 : 12);
// A body part's first exercise of the day is a pyramid: a little under the weight, climbing as reps fall.
const PYRAMID = [[12, 0.75], [10, 0.875], [8, 1], [6, 1.125]];
const pyramid = (n, kg) => PYRAMID.slice(0, n).map(([reps, w]) => ({ reps, kg: kg ? Math.max(2.5, round25(kg * w)) : kg }));
const canPyramid = (id, kg) => PYRAMID_LIFTS.includes(id) && (kg === null || kg >= 20);
const straight = (id, n, kg) => Array.from({ length: n }, () => ({ reps: repsFor(id), kg }));

// ---- Our own plans: one per number of days and focus ----
// Body-part days like the person's own split (Chest & arms, Back & shoulders, Legs, Glutes), more days
// for the focus. Sets come from the level and are then fitted to the rules.
// Each day is listed most important first: with 4 or 5 exercises a day the first ones are kept.
const D = {
  chestArms: ["chest-press", "curl", "pushdown", "bench-incline", "leg-raise", "hammer"],
  backShoulders: ["lat-pull", "shoulder-press", "cable-row", "lateral", "crunch", "db-row"],
  legs: ["leg-press", "rdl", "squat", "leg-curl", "calf", "leg-ext"],
  backGlutes: ["hip-thrust-machine", "face-pull", "hip-abduction", "cable-kickback", "crunch"],
  glutesHams: ["hip-thrust-machine", "rdl", "hip-abduction", "cable-kickback", "leg-raise", "leg-curl"],
  legsGlutes: ["leg-press", "rdl", "hip-thrust-machine", "hip-abduction", "calf", "cable-kickback"],
  legsGlutesB: ["squat", "leg-curl", "hip-thrust-machine", "cable-kickback", "leg-raise", "calf"],
  upperA: ["chest-press", "lat-pull", "shoulder-press", "cable-row", "crunch", "lateral"],
  upperB: ["bench-incline", "db-row", "lateral", "pushdown", "fly", "hammer"],
  upperC: ["bench-incline", "db-row", "lateral", "hammer", "skull", "reverse-pec"],
  // Split lower days for back-to-back weeks: quads one day, glutes and hamstrings the next.
  quads: ["leg-press", "squat", "leg-ext", "calf", "leg-raise", "bulgarian"],
  quadsB: ["squat", "bulgarian", "leg-ext", "calf", "crunch", "leg-press"],
  glutesHamsB: ["hip-thrust-machine", "leg-curl", "cable-kickback", "hip-abduction", "crunch", "rdl"],
};
export const TEMPLATES = {
  2: {
    balanced: [["chest-press", "lat-pull", "leg-press", "rdl", "shoulder-press", "curl"], ["bench-incline", "cable-row", "hip-thrust-machine", "squat", "pushdown", "leg-raise"]],
    upper: [["chest-press", "lat-pull", "shoulder-press", "leg-press", "rdl", "curl"], ["bench-incline", "cable-row", "lateral", "pushdown", "hip-thrust-machine", "leg-raise"]],
    lower: [["leg-press", "rdl", "hip-thrust-machine", "chest-press", "lat-pull", "shoulder-press"], ["squat", "leg-curl", "hip-abduction", "cable-row", "curl", "leg-raise"]],
  },
  3: {
    balanced: [D.chestArms, D.backShoulders, D.legsGlutes],
    upper: [D.upperA, ["leg-press", "rdl", "hip-thrust-machine", "pushdown", "hip-abduction", "calf"], D.upperB],
    // One upper day can't hold enough for four body parts, so each lower day carries upper work too.
    lower: [["leg-press", "rdl", "hip-thrust-machine", "curl", "hip-abduction", "calf"], ["chest-press", "lat-pull", "shoulder-press", "cable-row", "lateral", "bench-incline"], ["squat", "leg-curl", "hip-thrust-machine", "pushdown", "cable-kickback", "leg-raise"]],
  },
  4: {
    balanced: [D.chestArms, D.backShoulders, D.legs, D.backGlutes],
    upper: [D.chestArms, D.backShoulders, D.legsGlutes, D.upperC],
    lower: [D.legsGlutes, D.upperA, D.legsGlutesB, D.upperB],
  },
  5: {
    balanced: [D.chestArms, D.backShoulders, D.legs, D.backGlutes, D.upperB],
    upper: [D.chestArms, D.backShoulders, D.legsGlutes, D.upperA, D.upperB],
    lower: [D.legsGlutes, D.upperA, D.glutesHams, D.legsGlutesB, D.upperB],
  },
  6: {
    balanced: [D.chestArms, D.backShoulders, D.legsGlutes, D.upperB, D.upperA, D.legsGlutesB],
    upper: [D.chestArms, D.backShoulders, D.legsGlutes, D.chestArms, D.backShoulders, D.upperC],
    lower: [D.quads, D.glutesHams, D.upperA, D.quadsB, D.glutesHamsB, D.upperB],
  },
};
// Short days (4 or 5 exercises) where keeping the first ones isn't enough: their own lists.
const SHORT = {
  4: {
    2: {
      balanced: [["chest-press", "lat-pull", "leg-press", "rdl"], ["shoulder-press", "cable-row", "hip-thrust-machine", "curl"]],
      upper: [["chest-press", "lat-pull", "leg-press", "rdl"], ["shoulder-press", "cable-row", "lateral", "curl"]],
      lower: [["leg-press", "rdl", "hip-thrust-machine", "chest-press"], ["hip-abduction", "lat-pull", "shoulder-press", "curl"]],
    },
    3: {
      balanced: [["chest-press", "curl", "pushdown", "leg-press"], ["lat-pull", "shoulder-press", "cable-row", "lateral"], ["rdl", "hip-thrust-machine", "squat", "bench-incline"]],
      upper: [["chest-press", "lat-pull", "shoulder-press", "curl"], ["leg-press", "rdl", "hip-thrust-machine", "cable-row"], ["bench-incline", "lateral", "pushdown", "db-row"]],
      lower: [["leg-press", "rdl", "hip-thrust-machine", "chest-press"], ["lat-pull", "shoulder-press", "cable-row", "curl"], ["squat", "leg-curl", "hip-abduction", "lateral"]],
    },
    5: { lower: [D.legsGlutes, D.upperA, D.glutesHams, D.legsGlutesB, D.upperB].map((d) => d.slice(0, 4)) },
    6: { lower: [D.legsGlutes, D.upperA, D.legsGlutesB, D.legs, D.upperB, D.upperC].map((d) => d.slice(0, 4)) },
  },
  5: {
    2: {
      balanced: [["chest-press", "lat-pull", "leg-press", "rdl", "curl"], ["shoulder-press", "cable-row", "hip-thrust-machine", "pushdown", "leg-raise"]],
      upper: [["chest-press", "lat-pull", "shoulder-press", "leg-press", "rdl"], ["bench-incline", "cable-row", "lateral", "curl", "pushdown"]],
      lower: [["leg-press", "rdl", "hip-thrust-machine", "chest-press", "lat-pull"], ["hip-abduction", "shoulder-press", "cable-row", "curl", "leg-raise"]],
    },
    3: {
      upper: [["chest-press", "lat-pull", "shoulder-press", "cable-row", "curl"], ["leg-press", "rdl", "hip-thrust-machine", "calf", "pushdown"], ["bench-incline", "db-row", "lateral", "hammer", "leg-raise"]],
      lower: [["leg-press", "rdl", "hip-thrust-machine", "curl", "calf"], ["chest-press", "lat-pull", "shoulder-press", "cable-row", "lateral"], ["squat", "leg-curl", "hip-abduction", "pushdown", "leg-raise"]],
    },
  },
};
const daysFor = (perWeek, focus, perDay) => {
  const short = SHORT[perDay]?.[perWeek]?.[focus];
  if (short) return short;
  return (TEMPLATES[perWeek][focus] || TEMPLATES[perWeek].balanced).map((ids) => ids.slice(0, perDay));
};

const copy = (stored) => ({ ...stored, sessions: (stored?.sessions || []).map((s) => ({ ...s, exercises: (s.exercises || []).map((e) => ({ id: e.id, sets: (e.sets || []).map((x) => ({ ...x })) })) })) });

/** Our own plan for the answers: passes every rule (see tests/planRules.test.js). null when the answers can't make a good plan. */
export function templatePlan({ perWeek, level = "some", focus = "balanced", perDay = 6, kg = {} }) {
  if (!daysAllowed(level, perWeek)) return null;
  const days = daysFor(perWeek, focus, perDay);
  const stored = {
    sessions: days.map((ids) => {
      const firstOfPart = new Set();
      return {
        name: "",
        exercises: ids.map((id) => {
          const p = partOf(id), main = !firstOfPart.has(p);
          firstOfPart.add(p);
          const w = weightFor(id, kg);
          return { id, sets: main && canPyramid(id, w) ? pyramid(3, w) : straight(id, 3, w) };
        }),
      };
    }),
  };
  const plan = repairPlan(stored, { perWeek, level, focus, perDay, kg }, { template: true });
  // Some answers can't make a good plan (e.g. a regular lifter's volume in 3 days of 4 exercises): none, and the page greys them out.
  return checkPlan(plan, { perWeek, level, focus, perDay }).length ? null : plan;
}

/** For working on the templates: our plan for the answers and what it breaks, before the null guard. */
export function templateCheck({ perWeek, level = "some", focus = "balanced", perDay = 6, kg = {} }) {
  if (!daysAllowed(level, perWeek)) return { plan: null, issues: [{ code: "DAYS_ALLOWED", msg: "days not offered" }] };
  const stored = { sessions: daysFor(perWeek, focus, perDay).map((ids) => ({ name: "", exercises: ids.map((id) => ({ id, sets: straight(id, 3, weightFor(id, kg)) })) })) };
  const plan = repairPlan(stored, { perWeek, level, focus, perDay, kg });
  return { plan, issues: checkPlan(plan, { perWeek, level, focus, perDay }) };
}

// ---- Starting weights when the log has none ----
// A conservative 10-rep weight for each body part's main lift, as a share of body weight, by experience.
// Deliberately light (about 2-3 reps left in the tank): the first week is for finding the right weight.
// Women start at about 60% of these for the upper body and 75% for the lower body. Dumbbell curls are per hand.
const START_SHARE = {
  new: { chest: 0.35, back: 0.4, shoulders: 0.2, arms: 0.08, legs: 0.9, glutes: 0.5 },
  some: { chest: 0.5, back: 0.55, shoulders: 0.3, arms: 0.11, legs: 1.3, glutes: 0.8 },
  regular: { chest: 0.7, back: 0.7, shoulders: 0.4, arms: 0.14, legs: 1.8, glutes: 1.1 },
};
/**
 * Main-lift weights per body part: from the log where it has them, otherwise estimated from body weight, sex and level.
 * -> { kg: { part: kg }, estimated: [parts] }
 */
export function startingWeights({ logged = {}, exact = {}, bodyweight, sex, level = "some" }) {
  const bw = Number(bodyweight) > 30 ? Number(bodyweight) : 70;
  const share = START_SHARE[level] || START_SHARE.some;
  const kg = { exact, cap: {} }, estimated = [];
  PARTS.forEach((p) => {
    const women = sex === "female" ? (LOWER.includes(p) ? 0.75 : 0.6) : 1;
    // The most we'd scale other lifts from: a strong regular lifter of this body weight (+25%).
    kg.cap[p] = bw * START_SHARE.regular[p] * women * 1.25;
    if (Number(logged[p]) > 0) { kg[p] = Number(logged[p]); return; }
    kg[p] = Math.max(2.5, round25(bw * share[p] * women));
    estimated.push(p);
  });
  return { kg, estimated };
}

/** Your own 10-rep weight for each exercise you logged in the last 8 weeks: { exerciseId: kg }. */
export function loggedPerExercise(entries = [], today = new Date(), weeks = 8) {
  const from = new Date(today); from.setDate(from.getDate() - 7 * weeks);
  const fromYmd = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}`;
  const out = {};
  entries.forEach((e) => {
    if (e.kind !== "reps" || !(e.date >= fromYmd)) return;
    setsOf(e.amount || {}).forEach((x) => {
      const reps = Number(x.reps), w = Number(x.kg);
      if (!(w > 0) || reps < 1 || reps > 15) return;
      const ten = Math.max(2.5, round25((w * (1 + reps / 30)) / (1 + 10 / 30)));
      if (ten > (out[e.exerciseId] || 0)) out[e.exerciseId] = ten;
    });
  });
  return out;
}

// ---- The 4-week block: three weeks building, one lighter week ----
export const BLOCK_WEEKS = 4;
/** Which week of the 4-week block a date falls in (0-3), counting from the day the plan was saved. */
export function blockWeek(start, today = new Date()) {
  if (!start) return 0;
  const from = new Date(`${String(start).slice(0, 10)}T00:00:00`);
  const days = Math.floor((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - from) / 86400000);
  return days < 0 ? 0 : Math.floor(days / 7) % BLOCK_WEEKS;
}
/** The deload week: the same workouts with about half the sets, about 10% lighter. */
export function deloadPlan(stored) {
  return {
    ...stored,
    sessions: (stored?.sessions || []).map((s) => ({
      ...s,
      exercises: s.exercises.map((e) => ({
        ...e,
        sets: e.sets.slice(0, Math.max(2, Math.ceil(e.sets.length / 2))).map((x) => ({ ...x, kg: x.kg > 0 ? Math.max(2.5, round25(x.kg * 0.9)) : x.kg })),
      })),
    })),
  };
}

/**
 * Quick picks on the planner: the answer sets people want most. Each one makes a plan that passes every rule (tested).
 * - Starter: new lifters, 3 days a week (ACSM: 2-3 for novices), about an hour.
 * - Upper body: the most asked-for goal, 4 days with each upper body part twice a week.
 * - Glutes & legs: the lower-body version, 4 days with legs and glutes twice a week.
 */
export const PRESETS = [
  { key: "starter", label: "Starter", sub: "3 days · new to the gym", answers: { level: "new", perWeek: 3, perDay: 5, focus: "balanced" } },
  { key: "upper", label: "Upper body", sub: "4 days · chest, back, arms", answers: { level: "some", perWeek: 4, perDay: 5, focus: "upper" } },
  { key: "lower", label: "Glutes & legs", sub: "4 days · lower body", answers: { level: "some", perWeek: 4, perDay: 5, focus: "lower" } },
];

/** Whether these answers can make a plan that passes every rule (memoised: the page asks for every button). */
const possible = new Map();
export const planPossible = ({ perWeek, level = "some", focus = "balanced", perDay = 6 }) => {
  const key = `${perWeek}/${level}/${focus}/${perDay}`;
  if (!possible.has(key)) possible.set(key, Boolean(templatePlan({ perWeek, level, focus, perDay, kg: {} })));
  return possible.get(key);
};

/**
 * The closest answers that can make a plan: keeps what was just picked (`keep`), then moves exercises a day
 * up, then days. 0 days (no plan) is always fine.
 */
export function nearestPossible(answers, keep) {
  if (!answers.perWeek || planPossible(answers)) return answers;
  const perDays = [answers.perDay, 6, 5, 4].filter((v, i, l) => l.indexOf(v) === i);
  const days = [answers.perWeek, ...[1, -1, 2, -2, 3, -3, 4, -4].map((d) => answers.perWeek + d)].filter((d) => d >= 2 && d <= 6);
  const tries = keep === "perDay" ? days.map((d) => ({ ...answers, perWeek: d }))
    : keep === "perWeek" ? perDays.map((k) => ({ ...answers, perDay: k }))
    : [...perDays.map((k) => ({ ...answers, perDay: k })), ...days.flatMap((d) => perDays.map((k) => ({ ...answers, perWeek: d, perDay: k })))];
  return tries.find((t) => daysAllowed(t.level, t.perWeek) && planPossible(t)) || answers;
}

// ---- Repairs ----

const answersOf = (a) => ({ perWeek: a.perWeek, level: a.level || "some", focus: a.focus || "balanced", perDay: a.perDay || 6 });

/**
 * Fix what can be fixed in a plan so it passes the rules: names, coverage, day and muscle limits, variants,
 * weekly volume. Returns the stored plan; run checkPlan on it to see whether it passes.
 */
export function repairPlan(stored, answers, opts = {}) {
  const a = answersOf(answers);
  const LIMITS = limitsFor(a.perDay);
  const kg = answers.kg || {};
  const plan = copy(stored);
  let sessions = plan.sessions;

  // 1. Clean: known lifts only, no exercise twice in a day, 2-4 sets each, no empty days.
  sessions.forEach((s) => {
    const seen = new Set();
    s.exercises = s.exercises.filter((e) => partOf(e.id) && exerciseById(e.id)?.kind === "reps" && !seen.has(e.id) && seen.add(e.id));
    s.exercises.forEach((e) => {
      e.sets = e.sets.filter((x) => x && x.reps >= 1).slice(0, LIMITS.exerciseSets[1]);
      if (!e.sets.length) e.sets = straight(e.id, 3, weightFor(e.id, kg));
      while (e.sets.length < LIMITS.exerciseSets[0]) e.sets.push({ ...e.sets[e.sets.length - 1] });
      // Missing weights: fill from the starting weights (a pyramid climbs from the working weight).
      const w0 = weightFor(e.id, kg);
      // Weights that don't fit you: what you logged wins; an AI weight under half or over 1.5x ours is replaced.
      const pyrNow = e.sets.some((x) => x.reps !== e.sets[0].reps);
      const work = e.sets.find((x) => x.kg > 0)?.kg; // first set (a pyramid starts ~25% under the working weight)
      const workAt = work && pyrNow ? work / 0.75 : work;
      const logged = Number(kg.exact?.[e.id]) > 0;
      if (w0 > 0 && workAt && (logged ? Math.abs(workAt - w0) > 2.5 : workAt > w0 * 1.5 || workAt < w0 * 0.5)) {
        e.sets = pyrNow && canPyramid(e.id, w0) ? pyramid(e.sets.length, w0) : e.sets.map((x) => ({ ...x, kg: w0 }));
      }
      // Plates and dumbbells come in 2.5 kg steps (bodyweight stays 0).
      e.sets = e.sets.map((x) => (x.kg > 0 ? { ...x, kg: Math.max(2.5, round25(x.kg)) } : x));
      if (w0 !== null && e.sets.some((x) => x.kg === null || x.kg === undefined)) {
        const pyrNoKg = e.sets.some((x) => x.reps !== e.sets[0].reps);
        e.sets = pyrNoKg && canPyramid(e.id, w0) ? pyramid(e.sets.length, w0) : e.sets.map((x) => ({ ...x, kg: x.kg ?? w0 }));
      }
      // A pyramid only where the weight can climb; anything else becomes straight sets at its working weight.
      const pyr = e.sets.some((x) => x.reps !== e.sets[0].reps);
      const kgs = e.sets.map((x) => x.kg);
      const climbs = kgs.some((k) => !(k > 0)) || kgs.every((k, j) => j === 0 || k > kgs[j - 1]);
      if (pyr && (!PYRAMID_LIFTS.includes(e.id) || !climbs)) {
        const w = kgs.find((k) => k > 0) ?? kgs[0] ?? null;
        e.sets = e.sets.map(() => ({ reps: repsFor(e.id), kg: w }));
      }
    });
  });
  sessions = sessions.filter((s) => s.exercises.length);

  // One more set: a pyramid keeps climbing (fewer reps, more weight), straight sets repeat.
  const moreSet = (e) => {
    const last = e.sets[e.sets.length - 1];
    const pyr = e.sets.some((x) => x.reps !== e.sets[0].reps);
    e.sets.push(pyr ? { reps: Math.max(6, last.reps - 2), kg: last.kg ? Math.max(last.kg + 2.5, round25(last.kg * 1.125)) : last.kg } : { ...last });
  };
  const emph = a.focus === "upper" ? UPPER : a.focus === "lower" ? LOWER : [];
  // Helpers over the week.
  const all = () => sessions.flatMap((s) => s.exercises);
  const week = (p) => all().filter((e) => partOf(e.id) === p).reduce((t, e) => t + e.sets.length, 0);
  const daySets = (s) => s.exercises.reduce((t, e) => t + e.sets.length, 0);
  const muscleSets = (s, m) => s.exercises.filter((e) => muscleOf(e.id) === m).reduce((t, e) => t + e.sets.length, 0);
  const range = (p) => weekRange(a, p);
  const variantTaken = (id) => { const g = variantGroup(id); return g ? all().find((e) => g.includes(e.id) && e.id !== id)?.id : null; };
  const isMain = (s, e) => s.exercises.find((x) => partOf(x.id) === partOf(e.id)) === e;
  const canGrow = (s, e) => !CORE.includes(e.id) && !CALF.includes(e.id) && e.sets.length < LIMITS.exerciseSets[1] && daySets(s) < LIMITS.daySets[1] && muscleSets(s, muscleOf(e.id)) < LIMITS.muscleDay;
  const fits = (s, id, n = 3) => s.exercises.length < LIMITS.dayExercises[1] && !s.exercises.some((e) => e.id === id)
    && daySets(s) + n <= LIMITS.daySets[1] && muscleSets(s, muscleOf(id)) + n <= LIMITS.muscleDay;
  const newEx = (id, n = 3) => ({ id, sets: straight(id, n, weightFor(id, kg)) });
  // A day to put a new exercise for a body part: one that already trains it (or its half of the body), else the emptiest.
  const kindOf = (p) => (LOWER.includes(p) ? LOWER : UPPER);
  // A day whose neighbours (the days right before and after it) already train this muscle hard would lose its rest day.
  const clashes = (s, id) => {
    const i = sessions.indexOf(s), m = muscleOf(id);
    return backToBack(sessions.length).some(([x, y]) => (x === i && hardMuscles(sessions[y]).includes(m)) || (y === i && hardMuscles(sessions[x]).includes(m)));
  };
  const dayFor = (id) => {
    const p = partOf(id);
    const score = (s) => [clashes(s, id) ? 0 : 1, s.exercises.some((e) => partOf(e.id) === p) ? 2 : s.exercises.some((e) => kindOf(p).includes(partOf(e.id))) ? 1 : 0, -s.exercises.length];
    return sessions.filter((s) => fits(s, id) && !clashes(s, id)).sort((x, y) => { const sx = score(x), sy = score(y); return sy[0] - sx[0] || sy[1] - sx[1] || sy[2] - sx[2]; })[0];
  };
  // Add an exercise for a body part (from `ids`, best first, never a second version of a movement). -> true if added.
  const addFor = (ids) => {
    for (const id of ids) {
      const taken = variantTaken(id);
      const pick = taken ? null : id;
      if (!pick) continue;
      const day = dayFor(pick);
      if (day) { day.exercises.push(newEx(pick)); return true; }
    }
    return false;
  };
  // Swap out an accessory of a body part with sets to spare for one of `ids`. -> true if swapped.
  const swapFor = (ids) => {
    for (const id of ids) {
      if (variantTaken(id)) continue;
      for (const s of sessions) {
        if (s.exercises.some((e) => e.id === id)) continue;
        const spare = s.exercises.filter((e) => !isMain(s, e) && !protectedEx(e) && !emph.includes(partOf(e.id)) && partOf(e.id) !== partOf(id) && week(partOf(e.id)) - e.sets.length >= range(partOf(e.id))[0]
          && muscleSets(s, muscleOf(id)) + e.sets.length <= LIMITS.muscleDay)
          .sort((x, y) => (PYRAMID_LIFTS.includes(x.id) - PYRAMID_LIFTS.includes(y.id)) || (week(partOf(y.id)) - range(partOf(y.id))[0]) - (week(partOf(x.id)) - range(partOf(x.id))[0]))[0];
        if (spare) { s.exercises[s.exercises.indexOf(spare)] = newEx(id, spare.sets.length); return true; }
      }
    }
    return false;
  };
  // The only exercise covering a must-have movement (knee, hamstring, pulldown, row, lateral raise) stays.
  const COVER = [KNEE, HAMSTRING, VERTICAL_PULL, ROW, LATERAL];
  const protectedEx = (e) => CORE.includes(e.id) || CALF.includes(e.id) || COVER.some((g) => g.includes(e.id) && all().filter((x) => g.includes(x.id)).length === 1);
  const ensure = (ids) => all().some((e) => ids.includes(e.id)) || addFor(ids) || swapFor(ids);

  // 2. One version of a movement a week: later versions become the first one (or go, if it's already that day).
  sessions.forEach((s) => {
    s.exercises = s.exercises.flatMap((e) => {
      const first = variantTaken(e.id);
      if (!first || all().findIndex((x) => x.id === first) > all().indexOf(e)) return [e];
      if (s.exercises.some((x) => x.id === first)) return [];
      // Same sets, same reps, at the weight for the other version: a pyramid still climbs from it.
      const w = weightFor(first, kg) ?? e.sets.find((x) => x.kg > 0)?.kg ?? null;
      const pyr = e.sets.some((x) => x.reps !== e.sets[0].reps);
      return [{ id: first, sets: pyr && canPyramid(first, w) ? pyramid(e.sets.length, w) : straight(first, e.sets.length, w) }];
    });
  });

  // 3. Day limits: at most 6 exercises, 20 sets, 10 sets of one muscle. Trim accessories of the body part with the most to spare.
  const surplus = (p) => week(p) - range(p)[0];
  sessions.forEach((s) => {
    const trimOne = (test) => {
      const e = s.exercises.filter((x) => test(x) && x.sets.length > LIMITS.exerciseSets[0]).sort((x, y) => (isMain(s, x) - isMain(s, y)) || surplus(partOf(y.id)) - surplus(partOf(x.id)))[0];
      if (e) { e.sets.pop(); return true; }
      const drop = s.exercises.filter((x) => test(x) && !isMain(s, x) && !protectedEx(x)).sort((x, y) => surplus(partOf(y.id)) - surplus(partOf(x.id)))[0];
      if (drop) { s.exercises.splice(s.exercises.indexOf(drop), 1); return true; }
      return false;
    };
    while (s.exercises.length > LIMITS.dayExercises[1]) {
      const drop = s.exercises.filter((x) => !isMain(s, x) && !protectedEx(x)).sort((x, y) => (PYRAMID_LIFTS.includes(x.id) - PYRAMID_LIFTS.includes(y.id)) || surplus(partOf(y.id)) - surplus(partOf(x.id)))[0] || s.exercises[s.exercises.length - 1];
      s.exercises.splice(s.exercises.indexOf(drop), 1);
    }
    [...new Set(s.exercises.map((e) => muscleOf(e.id)))].forEach((m) => {
      while (muscleSets(s, m) > LIMITS.muscleDay && trimOne((x) => muscleOf(x.id) === m));
    });
    while (daySets(s) > LIMITS.daySets[1] && trimOne(() => true));
  });

  // 4. Coverage: legs get knee and hamstring work, back a pulldown and a row, shoulders a lateral raise.
  if (week("legs") > 0) { ensure(KNEE.filter((id) => CANDIDATES.legs.includes(id))); ensure(HAMSTRING); }
  if (week("back") >= 6 || range("back")[0] >= 6) { ensure(VERTICAL_PULL); ensure(ROW); }
  if (week("shoulders") >= 6 || range("shoulders")[0] >= 6) ensure(LATERAL);

  // 5. Level: more experienced lifters do 4 sets on the day's main lifts, regulars also on focus accessories.
  if (a.level !== "new") sessions.forEach((s) => s.exercises.forEach((e) => {
    if (isMain(s, e) && canGrow(s, e) && week(partOf(e.id)) < range(partOf(e.id))[1]) moreSet(e);
  }));

  // 6. Weekly volume: top up body parts under their range (focus first), trim those over it.
  // Room in a full day: a set (or a spare exercise) from a body part that is over the bottom of its range.
  const makeRoom = (s, p) => {
    const spare = (x) => { const q = partOf(x.id); return q && PARTS.includes(q) && q !== p && week(q) - 1 >= range(q)[0]; };
    const set = s.exercises.filter((x) => spare(x) && x.sets.length > LIMITS.exerciseSets[0]).sort((x, y) => (isMain(s, x) - isMain(s, y)) || (week(partOf(y.id)) - range(partOf(y.id))[0]) - (week(partOf(x.id)) - range(partOf(x.id))[0]))[0];
    if (set) { set.sets.pop(); return true; }
    const drop = s.exercises.filter((x) => spare(x) && !isMain(s, x) && !protectedEx(x) && week(partOf(x.id)) - x.sets.length >= range(partOf(x.id))[0] && s.exercises.length > LIMITS.dayExercises[0])
      .sort((x, y) => (COMPOUND.includes(x.id) - COMPOUND.includes(y.id)))[0];
    if (drop) { s.exercises.splice(s.exercises.indexOf(drop), 1); return true; }
    return false;
  };
  const growOne = (p) => {
    const e = sessions.flatMap((s) => s.exercises.filter((x) => partOf(x.id) === p && canGrow(s, x)).map((x) => ({ s, x })))
      .sort((m, n) => m.x.sets.length - n.x.sets.length)[0];
    if (e) { moreSet(e.x); return true; }
    // Only the day's 20-set cap is in the way: make room, then add the set.
    const full = sessions.flatMap((s) => s.exercises.filter((x) => partOf(x.id) === p && !CORE.includes(x.id) && !CALF.includes(x.id) && x.sets.length < LIMITS.exerciseSets[1]
      && muscleSets(s, muscleOf(x.id)) < LIMITS.muscleDay && daySets(s) >= LIMITS.daySets[1]).map((x) => ({ s, x })))[0];
    if (full && makeRoom(full.s, p)) { moreSet(full.x); return true; }
    return addFor(CANDIDATES[p].filter((id) => !all().some((x) => x.id === id))) || addFor(CANDIDATES[p]) || swapFor(CANDIDATES[p].filter((id) => !all().some((x) => x.id === id)));
  };
  const trimPart = (p) => {
    // A whole accessory first (better 4 exercises of 3 sets than 6 of 2), if that doesn't drop the part under its range.
    for (const s of sessions) {
      if (s.exercises.length <= LIMITS.dayExercises[0]) continue;
      const e = s.exercises.filter((x) => partOf(x.id) === p && !isMain(s, x) && !protectedEx(x) && week(p) - x.sets.length >= range(p)[0]).sort((x, y) => (PYRAMID_LIFTS.includes(x.id) - PYRAMID_LIFTS.includes(y.id)) || x.sets.length - y.sets.length)[0];
      if (e) { s.exercises.splice(s.exercises.indexOf(e), 1); return true; }
    }
    for (const s of sessions) {
      const e = s.exercises.filter((x) => partOf(x.id) === p && x.sets.length > LIMITS.exerciseSets[0]).sort((x, y) => (isMain(s, x) - isMain(s, y)) || y.sets.length - x.sets.length)[0];
      if (e) { e.sets.pop(); return true; }
    }
    return false;
  };
  const byNeed = () => [...PARTS].sort((x, y) => (emph.includes(y) - emph.includes(x)) || (range(y)[0] - week(y)) - (range(x)[0] - week(x)));
  for (let guard = 0; guard < 200; guard++) {
    const low = byNeed().find((p) => week(p) < range(p)[0] && (week(p) > 0 || range(p)[0] > 0));
    if (!low || !growOne(low)) break;
  }
  PARTS.forEach((p) => { for (let g = 0; g < 50 && week(p) > range(p)[1]; g++) if (!trimPart(p)) break; });
  // Regular lifters: focus parts toward the top of their range, while the days have room.
  if (a.level === "regular") emph.forEach((p) => { for (let g = 0; g < 20 && week(p) < range(p)[1] - 2; g++) {
    const e = sessions.flatMap((s) => s.exercises.filter((x) => partOf(x.id) === p && canGrow(s, x)).map((x) => ({ s, x })))[0];
    if (!e) break; moreSet(e.x);
  } });

  // The focus must show: focus parts average more sets than the rest. Grow focus parts, then trim the rest.
  if (emph.length) {
    const rest = PARTS.filter((p) => !emph.includes(p));
    const avg = (ps) => ps.reduce((t, p) => t + week(p), 0) / ps.length;
    // Trim the rest first (the biggest first, never under its range), then grow focus parts with room.
    const growNoSwap = (p) => {
      const e = sessions.flatMap((s) => s.exercises.filter((x) => partOf(x.id) === p && canGrow(s, x)).map((x) => ({ s, x }))).sort((m, n) => m.x.sets.length - n.x.sets.length)[0];
      if (e) { moreSet(e.x); return true; }
      return addFor(CANDIDATES[p].filter((id) => !all().some((x) => x.id === id))) || addFor(CANDIDATES[p]);
    };
    // Twice a week for each focus part: add one of its exercises to another day (or swap out a non-focus accessory).
    if (a.perWeek >= 3) emph.forEach((p) => {
      const on = () => sessions.filter((s) => s.exercises.some((e) => partOf(e.id) === p));
      for (let g = 0; g < 3 && on().length < 2; g++) {
        const ids = CANDIDATES[p].filter((id) => !variantTaken(id));
        const other = sessions.filter((s) => !on().includes(s));
        const day = other.find((s) => ids.some((id) => fits(s, id))) ;
        if (day) { day.exercises.push(newEx(ids.find((id) => fits(day, id)))); continue; }
        // No room: swap a non-focus accessory on another day.
        // Give up an isolation move before a big lift.
        const spot = other.flatMap((s) => s.exercises.filter((e) => !emph.includes(partOf(e.id)) && !isMain(s, e) && !protectedEx(e)).map((e) => ({ s, e })))
          .sort((x, y) => PYRAMID_LIFTS.includes(x.e.id) - PYRAMID_LIFTS.includes(y.e.id))[0];
        const id = spot && ids.find((x) => !spot.s.exercises.some((e) => e.id === x) && muscleSets(spot.s, muscleOf(x)) + spot.e.sets.length <= LIMITS.muscleDay);
        if (!id) break;
        spot.s.exercises[spot.s.exercises.indexOf(spot.e)] = newEx(id, spot.e.sets.length);
      }
    });
    for (let g = 0; g < 80 && !(avg(emph) >= 1.25 * avg(rest)); g++) {
      const down = [...rest].sort((x, y) => week(y) - week(x)).find((p) => week(p) - 3 >= range(p)[0] && trimPart(p));
      if (down) continue;
      const up = [...emph].sort((x, y) => week(x) - week(y)).find((p) => week(p) < range(p)[1] && growNoSwap(p));
      if (!up) break;
    }
  }

  // 7. Push/pull balance: back at least chest - 2.
  for (let g = 0; g < 20 && week("back") < week("chest") - 2; g++) if (!growOne("back") && !trimPart("chest")) break;

  // 8. Each day a real workout: at least 4 exercises and 10 sets.
  sessions.forEach((s) => {
    for (let g = 0; g < 10 && (s.exercises.length < LIMITS.dayExercises[0] || daySets(s) < LIMITS.daySets[0]); g++) {
      const grow = s.exercises.find((e) => canGrow(s, e) && week(partOf(e.id)) < range(partOf(e.id))[1]);
      if (s.exercises.length >= LIMITS.dayExercises[0] && grow) { moreSet(grow); continue; }
      const parts = [...new Set(s.exercises.map((e) => partOf(e.id)))].filter((p) => PARTS.includes(p));
      const want = [...parts, ...PARTS].find((p) => week(p) + 3 <= range(p)[1] && CANDIDATES[p].some((id) => fits(s, id) && !variantTaken(id)));
      const id = want && CANDIDATES[want].find((x) => fits(s, x) && !variantTaken(x));
      if (!id) break;
      s.exercises.push(newEx(id));
    }
  });

  // Over the top of a range after the top-ups: trim again.
  PARTS.forEach((p) => { for (let g = 0; g < 50 && week(p) > range(p)[1]; g++) if (!trimPart(p)) break; });

  // Coverage once more, in case trimming or swaps moved things.
  if (week("legs") > 0) { ensure(KNEE.filter((id) => CANDIDATES.legs.includes(id))); ensure(HAMSTRING); }
  if (week("back") >= 6) { ensure(VERTICAL_PULL); ensure(ROW); }
  if (week("shoulders") >= 6) ensure(LATERAL);

  // Core twice a week and calves once (when there is room for 5+ a day): on the days with the most room.
  if (a.perDay >= 5) {
    const addTo = (ids, howMany) => {
      for (let g = 0; g < howMany; g++) {
        const free = sessions.filter((s) => !s.exercises.some((e) => ids.includes(e.id)));
        const day = free.filter((s) => ids.some((id) => fits(s, id))).sort((x, y) => daySets(x) - daySets(y))[0];
        if (day) { day.exercises.push(newEx(ids.find((id) => fits(day, id) && !variantTaken(id)) || ids.find((id) => fits(day, id)))); continue; }
        // Full days: swap out an isolation move of the body part with the most sets to spare.
        // A focus part may give up an exercise only if it stays clearly ahead of the rest (the FOCUS rule).
        const restParts = PARTS.filter((p) => !emph.includes(p));
        const focusHolds = (e) => {
          if (!emph.includes(partOf(e.id))) return true;
          const avg = (ps, minus) => ps.reduce((t, p) => t + week(p) - (p === partOf(e.id) ? minus : 0), 0) / ps.length;
          return avg(emph, e.sets.length) >= 1.25 * avg(restParts, 0);
        };
        const spot = free.flatMap((s) => s.exercises.filter((e) => !COMPOUND.includes(e.id) && !protectedEx(e) && !CORE.includes(e.id) && !CALF.includes(e.id)
          && partOf(e.id) && PARTS.includes(partOf(e.id)) && week(partOf(e.id)) - e.sets.length >= range(partOf(e.id))[0] && focusHolds(e)).map((e) => ({ s, e })))
          .sort((x, y) => (emph.includes(partOf(x.e.id)) - emph.includes(partOf(y.e.id))) || (week(partOf(y.e.id)) - range(partOf(y.e.id))[0]) - (week(partOf(x.e.id)) - range(partOf(x.e.id))[0]))[0];
        if (!spot) break;
        spot.s.exercises[spot.s.exercises.indexOf(spot.e)] = newEx(ids[0], 3);
      }
    };
    const coreDays = () => sessions.filter((s) => s.exercises.some((e) => CORE.includes(e.id))).length;
    const coreNeed = a.perWeek >= 4 ? 2 : 1;
    if (coreDays() < coreNeed) addTo(CORE, coreNeed - coreDays());
    if (a.perWeek >= 3 && week("legs") > 0 && !all().some((e) => CALF.includes(e.id))) {
      const legDays = sessions.filter((s) => s.exercises.some((e) => partOf(e.id) === "legs"));
      const day = legDays.find((s) => fits(s, "calf"));
      if (day) day.exercises.push(newEx("calf")); else addTo(CALF, 1);
    }
  }

  // Rest days: order the workouts so no muscle is trained hard two days running (ACSM: 48 hours).
  // The first order that works, closest to the one we had.
  const pairs = backToBack(sessions.length);
  if (pairs.length && sessions.length <= 6) {
    const clash = (order) => pairs.reduce((t, [i, j]) => t + hardMuscles(order[i]).filter((m) => hardMuscles(order[j]).includes(m)).length, 0);
    let best = sessions, bestClash = clash(sessions);
    const permute = (rest, done) => {
      if (!bestClash) return;
      if (!rest.length) { const c = clash(done); if (c < bestClash) { best = done; bestClash = c; } return; }
      rest.forEach((x, i) => permute([...rest.slice(0, i), ...rest.slice(i + 1)], [...done, x]));
    };
    permute(sessions, []);
    sessions = best;
  }

  // Big lifts first, then isolation moves; otherwise the order stays as it was.
  sessions.forEach((s) => { s.exercises = [...s.exercises.filter((e) => COMPOUND.includes(e.id)), ...s.exercises.filter((e) => !COMPOUND.includes(e.id))]; });

  // 9. Names say what each day trains; two days with the same name are A and B.
  if (opts.rename !== false) {
    const names = sessions.map((s) => nameFor([...new Set(s.exercises.map((e) => partOf(e.id)).filter((p) => p !== "core"))]));
    const total = {}, seen = {};
    names.forEach((n) => { total[n] = (total[n] || 0) + 1; });
    sessions.forEach((s, i) => { seen[names[i]] = (seen[names[i]] || 0) + 1; s.name = total[names[i]] > 1 ? `${names[i]} ${String.fromCharCode(64 + seen[names[i]])}` : names[i]; });
  }
  return { ...plan, sessions };
}

/**
 * The plan to show for an AI answer: the AI's plan repaired, or, if it still breaks a rule, our own plan.
 * -> { plan, source: "ai" | "ours", issues } (issues: what the AI plan still broke, for logging).
 */
export function finalPlan(aiStored, answers) {
  const repaired = aiStored ? repairPlan(aiStored, answers) : null;
  const issues = repaired ? checkPlan(repaired, answersOf(answers)) : [{ code: "NO_PLAN", msg: "no plan" }];
  if (repaired && !issues.length) return { plan: repaired, source: "ai", issues };
  return { plan: templatePlan(answers), source: "ours", issues };
}
