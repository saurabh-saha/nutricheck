// A gym plan from a person's goals, the way the calorie plan comes from theirs.
// They say how many days a week they train, how experienced they are, whether to grow the upper
// or lower body, and for each body part how many days it should be trained and what weight they
// use now. The plan spreads the body parts over the training days and picks exercises, sets and
// starting weights. Rules of thumb, not a prescription: each muscle about twice a week and
// 8-16 hard sets a week covers most people.
import { exerciseById } from "./exercises.js";

export const PARTS = ["chest", "back", "shoulders", "arms", "legs", "glutes"];
export const UPPER = ["chest", "back", "shoulders", "arms"];
export const LOWER = ["legs", "glutes"];
export const PART_LABEL = { chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms", legs: "Legs", glutes: "Glutes", core: "Core" };
const CORE_IDS = ["leg-raise", "crunch", "russian", "bicycle"];

export const LEVELS = [
  { key: "new", label: "Just starting", sub: "Under 3 months", sets: 8 },
  { key: "some", label: "Some months", sub: "3 to 12 months", sets: 10 },
  { key: "regular", label: "Regular lifter", sub: "A year or more", sets: 12 },
];
export const FOCUSES = [
  { key: "balanced", label: "Balanced" },
  { key: "upper", label: "Grow upper body" },
  { key: "lower", label: "Grow lower body" },
];

// Per body part: the lift whose weight you tell us ("main"), then the rest, each with the share
// of the main lift's weight to start from. 0 = bodyweight. Dumbbell moves are per hand.
const LIB = {
  chest: { main: "chest-press", rest: [["bench", 1.1], ["bench-incline", 0.35], ["fly", 0.2], ["pushup", 0], ["cable-cross", 0.25]] },
  back: { main: "lat-pull", rest: [["cable-row", 0.9], ["bent-row", 0.8], ["db-row", 0.4], ["pullup", 0]] },
  shoulders: { main: "shoulder-press", rest: [["ohp", 1.1], ["lateral", 0.2], ["rear-delt", 0.15], ["reverse-pec", 0.15], ["front-raise", 0.2]] },
  arms: { main: "curl", rest: [["pushdown", 1.2], ["hammer", 0.9], ["skull", 0.8]] },
  legs: { main: "leg-press", rest: [["squat", 0.55], ["rdl", 0.5], ["leg-curl", 0.3], ["lunge", 0.2], ["calf", 0.6]] },
  glutes: { main: "hip-thrust-machine", rest: [["hip-thrust", 1], ["glute-bridge", 0.8], ["cable-kickback", 0.2], ["hip-abduction", 0.8]] },
};
export const mainLiftOf = (part) => exerciseById(LIB[part].main);

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round25 = (n) => Math.round(n / 2.5) * 2.5;

export const MAX_SETS = 4; // per exercise, per day

// The main lift as a pyramid: start a little under what you use now, add weight each set, drop the reps.
// 4 sets, 40 kg now: 30 x 12, 35 x 10, 40 x 8, 45 x 6. Fewer sets stop earlier, so they never top your weight.
const PYRAMID = [
  { reps: 12, w: 0.75 }, { reps: 10, w: 0.875 }, { reps: 8, w: 1 }, { reps: 6, w: 1.125 },
];
export function pyramid(n, kg) {
  const steps = n === 4 ? PYRAMID : n === 3 ? PYRAMID.slice(0, 3) : n === 2 ? PYRAMID.slice(1, 3) : [PYRAMID[2]];
  return steps.map((st) => ({ reps: st.reps, kg: kg ? Math.max(2.5, round25(kg * st.w)) : null }));
}

/** Days a week for each body part: about twice each; the focus gets one more, the rest drops to one. */
export function suggestDays({ perWeek, focus = "balanced" }) {
  const N = clamp(Math.round(perWeek) || 0, 0, 7);
  const base = Math.min(N, 2);
  const high = Math.min(N, base + (N >= 4 ? 1 : 0));
  const low = N >= 3 ? 1 : base;
  const emphasised = focus === "upper" ? UPPER : focus === "lower" ? LOWER : [];
  const out = {};
  PARTS.forEach((p) => {
    out[p] = focus === "balanced" ? base : emphasised.includes(p) ? high : low;
  });
  return out;
}

/** Hard sets a week for each body part. */
export function weeklySets({ level = "some", focus = "balanced" }) {
  const base = (LEVELS.find((l) => l.key === level) || LEVELS[1]).sets;
  const emphasised = focus === "upper" ? UPPER : focus === "lower" ? LOWER : [];
  return Object.fromEntries(PARTS.map((p) => [p, focus === "balanced" ? base : emphasised.includes(p) ? base + 4 : Math.max(6, base - 3)]));
}

export const MAX_EXERCISES = 4; // per day: no more than four exercises, so a day never runs long

// One more day for a body part: not one of its days already, a session with room (a day holds at most
// MAX_EXERCISES body parts, one exercise each at minimum), as far from its other days as possible, then
// with its own kind (upper with upper, lower with lower, so days read as Upper / Lower), then the quietest.
function nextDay(N, have, count, kind, kinds, mix = false) {
  const other = kind === "upper" ? "lower" : "upper";
  let best = null;
  for (let d = 0; d < N; d++) {
    if (have.includes(d) || count[d] >= MAX_EXERCISES) continue;
    const spacing = have.length ? Math.min(...have.map((h) => Math.min(Math.abs(h - d), N - Math.abs(h - d)))) : 99;
    const score = [spacing, mix ? 0 : (kinds[d][kind] || 0) - (kinds[d][other] || 0), -count[d]];
    const better = !best || score.some((v, i) => best.score.slice(0, i).every((w, j) => w === score[j]) && v > best.score[i]);
    if (better) best = { d, score };
  }
  return best ? best.d : -1;
}

const nameSession = (parts) => {
  const set = new Set(parts);
  const upper = UPPER.filter((p) => set.has(p)), lower = LOWER.filter((p) => set.has(p));
  if (upper.length && lower.length) return "Full body";
  if (lower.length) return "Lower body";
  if (upper.every((p) => ["chest", "shoulders", "arms"].includes(p)) && set.has("chest")) return "Push";
  if (upper.every((p) => ["back", "arms"].includes(p))) return "Pull";
  return "Upper body";
};

/**
 * { perWeek, level, focus, parts: { chest: { days, kg }, ... } } -> the week:
 * { sessions: [{ name, parts, exercises: [{ id, name, part, sets, reps, kg, setsDetail: [{ reps, kg }], pyramid }] }], weeklySets: {part: n}, unused } or null.
 * `unused` = training days the body-part days did not need (the plan then has fewer sessions than perWeek).
 * `unmet` = body parts that could not get all their days because a day holds at most MAX_EXERCISES exercises: { part: days short }.
 * `kg` is the weight you use now for the part's main lift (or empty); the rest follow from it.
 */
export function buildPlan({ perWeek, level = "some", focus = "balanced", parts = {}, style = "twice" }) {
  const N = clamp(Math.round(perWeek) || 0, 0, 7);
  if (!N) return null;
  if (style === "split") return splitPlan({ perWeek: N, parts });
  const target = weeklySets({ level, focus });
  const wanted = Object.fromEntries(PARTS.map((p) => [p, clamp(Math.round(Number(parts[p]?.days) || 0), 0, N)]));
  // Everyone gets a first day before anyone gets a second, so a crowded week shortchanges nobody.
  // Days read best as Upper / Lower; if that leaves a body part short of the days it asked for, mix them instead.
  const order = [...PARTS].sort((a, b) => wanted[b] - wanted[a]);
  const schedule = (mix) => {
    const sessions = Array.from({ length: N }, () => ({ parts: [] }));
    const count = Array(N).fill(0);
    const kinds = Array.from({ length: N }, () => ({ upper: 0, lower: 0 }));
    const placed = Object.fromEntries(PARTS.map((p) => [p, []]));
    for (let round = 1; round <= N; round++) {
      order.filter((p) => wanted[p] >= round).forEach((p) => {
        const kind = LOWER.includes(p) ? "lower" : "upper";
        const d = nextDay(N, placed[p], count, kind, kinds, mix);
        if (d < 0) return;
        placed[p].push(d); count[d] += 1; kinds[d][kind] += 1;
        sessions[d].parts.push({ part: p });
      });
    }
    const short = PARTS.reduce((t, p) => t + (wanted[p] - placed[p].length), 0);
    return { sessions, placed, short };
  };
  const tidy = schedule(false);
  const { sessions, placed } = tidy.short > 0 ? (() => { const m = schedule(true); return m.short < tidy.short ? m : tidy; })() : tidy;
  const days = Object.fromEntries(PARTS.filter((p) => placed[p].length).map((p) => [p, placed[p].length]));
  const unmet = Object.fromEntries(PARTS.filter((p) => wanted[p] > placed[p].length).map((p) => [p, wanted[p] - placed[p].length]));

  const seenCount = {};
  const total = {};
  // A training day nothing landed on isn't a workout: the plan is as long as the days that have work in them.
  const out = sessions.filter((s) => s.parts.length).map((s) => {
    const inDay = PARTS.filter((p) => s.parts.some((x) => x.part === p));
    const setsFor = Object.fromEntries(inDay.map((p) => [p, clamp(Math.round(target[p] / days[p]), 2, 8)]));
    // One exercise per body part; spare room (up to MAX_EXERCISES) goes to whoever needs the most sets.
    const n = Object.fromEntries(inDay.map((p) => [p, 1]));
    for (let spare = MAX_EXERCISES - inDay.length; spare > 0; spare--) {
      const need = inDay.filter((p) => setsFor[p] > MAX_SETS * n[p] && n[p] < 3).sort((a, b) => setsFor[b] / n[b] - setsFor[a] / n[a])[0];
      if (!need) break;
      n[need] += 1;
    }
    const exercises = [];
    inDay.forEach((p) => {
      const k = (seenCount[p] = (seenCount[p] ?? -1) + 1);
      const lib = LIB[p];
      const others = lib.rest.map((r, i) => lib.rest[(i + k) % lib.rest.length]); // rotate between sessions for variety
      const chosen = [[lib.main, 1], ...others.slice(0, n[p] - 1)];
      const kg = Number(parts[p]?.kg) > 0 ? Number(parts[p].kg) : null;
      chosen.forEach(([id, ratio], i) => {
        const ex = exerciseById(id);
        const mine = Math.min(MAX_SETS, Math.floor(setsFor[p] / chosen.length) + (i < setsFor[p] % chosen.length ? 1 : 0));
        const working = ratio === 0 ? 0 : kg ? Math.max(2.5, round25(kg * ratio)) : null;
        // The main lift pyramids; the rest are straight sets at their own weight.
        const detail = i === 0 ? pyramid(mine, working) : Array.from({ length: mine }, () => ({ reps: 12, kg: working }));
        exercises.push({ id, name: ex?.name ?? id, part: p, sets: mine, reps: i === 0 ? 10 : 12, kg: working, setsDetail: detail, pyramid: i === 0 && mine > 1 });
        total[p] = (total[p] || 0) + mine;
      });
    });
    return { name: nameSession(inDay), parts: inDay, exercises };
  });
  // Same name twice (two "Lower body" days): A and B.
  const seen = {};
  out.forEach((s) => { seen[s.name] = (seen[s.name] || 0) + 1; });
  const idx = {};
  out.forEach((s) => { if (seen[s.name] > 1) { idx[s.name] = (idx[s.name] || 0) + 1; s.name += ` ${String.fromCharCode(64 + idx[s.name])}`; } });
  return { sessions: out, weeklySets: total, days, unmet, unused: N - out.length };
}

/** Planned total weight lifted (kg x reps over every set) per body part for the week. 0 where no weight is known. */
export function plannedVolume(plan) {
  const out = {};
  (plan?.sessions || []).forEach((sess) => sess.exercises.forEach((e) => {
    out[e.part] = (out[e.part] || 0) + e.setsDetail.reduce((t, x) => t + (x.kg || 0) * x.reps, 0);
  }));
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v)]));
}

// ---- A plan you edit yourself ----
// Stored in the profile as { sessions: [{ name, exercises: [{ id, sets: [{ reps, kg }] }] }] }, the same
// shape whether it started as a suggestion or from scratch. `hydratePlan` turns it back into what the
// Workout page and the plan view use.

export const MAX_DAYS = 7;

/** A built plan -> the stored, editable form. */
export function dehydratePlan(plan) {
  return {
    sessions: (plan?.sessions || []).map((s) => ({
      name: s.name,
      exercises: s.exercises.map((e) => ({ id: e.id, sets: e.setsDetail.map((x) => ({ reps: x.reps, kg: x.kg ?? null })) })),
    })),
  };
}

/** Stored plan -> { sessions, weeklySets, days, unmet, unused } like buildPlan, skipping exercises we no longer know. */
export function hydratePlan(stored) {
  const weeklySets = {};
  const days = {};
  const sessions = (stored?.sessions || []).map((s, i) => {
    const exercises = (s.exercises || []).map((e) => {
      const ex = exerciseById(e.id);
      if (!ex || ex.kind !== "reps") return null;
      const setsDetail = (e.sets?.length ? e.sets : [{ reps: 10, kg: null }]).map((x) => ({ reps: Math.max(1, Math.round(Number(x.reps)) || 10), kg: Number(x.kg) > 0 ? Number(x.kg) : x.kg === 0 ? 0 : null }));
      const uniform = setsDetail.every((x) => x.reps === setsDetail[0].reps && x.kg === setsDetail[0].kg);
      return { id: ex.id, name: ex.name, part: PARTS.includes(ex.category) ? ex.category : CORE_IDS.includes(ex.id) ? "core" : "other", sets: setsDetail.length, reps: setsDetail[0].reps, kg: setsDetail[0].kg, setsDetail, pyramid: !uniform };
    }).filter(Boolean);
    exercises.forEach((e) => { weeklySets[e.part] = (weeklySets[e.part] || 0) + e.sets; });
    const parts = [...new Set(exercises.map((e) => e.part))].filter((p) => PARTS.includes(p));
    parts.forEach((p) => { days[p] = (days[p] || 0) + 1; });
    return { name: String(s.name || `Day ${i + 1}`).slice(0, 40), parts, exercises };
  }).filter((s) => s.exercises.length);
  return { sessions, weeklySets, days, unmet: {}, unused: 0 };
}

const copy = (plan) => ({ sessions: plan.sessions.map((s) => ({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x })) })) })) });
const move = (list, i, by) => {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};

/** Pure edits on the stored form. Each returns a new plan. */
export const planEdit = {
  addDay: (plan, name) => (plan.sessions.length >= MAX_DAYS ? plan : { sessions: [...plan.sessions, { name: name || `Day ${plan.sessions.length + 1}`, exercises: [] }] }),
  removeDay: (plan, i) => ({ sessions: plan.sessions.filter((_, j) => j !== i) }),
  moveDay: (plan, i, by) => ({ sessions: move(plan.sessions, i, by) }),
  renameDay: (plan, i, name) => { const p = copy(plan); p.sessions[i].name = name; return p; },
  addExercise: (plan, i, id) => {
    const p = copy(plan);
    if (p.sessions[i].exercises.some((e) => e.id === id)) return p;
    p.sessions[i].exercises.push({ id, sets: [0, 1, 2].map(() => ({ reps: 10, kg: null })) });
    return p;
  },
  removeExercise: (plan, i, j) => { const p = copy(plan); p.sessions[i].exercises.splice(j, 1); return p; },
  moveExercise: (plan, i, j, by) => { const p = copy(plan); p.sessions[i].exercises = move(p.sessions[i].exercises, j, by); return p; },
  setSet: (plan, i, j, k, patch) => { const p = copy(plan); Object.assign(p.sessions[i].exercises[j].sets[k], patch); return p; },
  setSets: (plan, i, j, sets) => { const p = copy(plan); p.sessions[i].exercises[j].sets = sets.slice(0, 8).map((x) => ({ reps: x.reps, kg: x.kg || null })); return p; },
  addSet: (plan, i, j) => {
    const p = copy(plan);
    const sets = p.sessions[i].exercises[j].sets;
    if (sets.length < 8) sets.push({ ...(sets[sets.length - 1] || { reps: 10, kg: null }) });
    return p;
  },
  removeSet: (plan, i, j, k) => {
    const p = copy(plan);
    const sets = p.sessions[i].exercises[j].sets;
    if (sets.length > 1) sets.splice(k, 1);
    return p;
  },
};


// ---- The split: one day per muscle group, up to six exercises a day ----
// Day 1 chest and arms, day 2 back and shoulders, day 3 legs, day 4 glutes. With fewer days they fold together.
// Each entry: [exercise id, share of the weight you gave for `from`, from]. The first of each body part
// is the pyramid (4 sets); the rest are 3 straight sets at the exercise's usual reps.
export const SPLIT_MAX = 6;
const DAYS_4 = [
  { name: "Chest & arms", items: [["chest-press", 1, "chest", true], ["fly", 0.2, "chest"], ["bench-incline", 0.35, "chest"], ["hammer", 0.9, "arms"], ["curl", 1, "arms"], ["pushdown", 1.2, "arms"]] },
  { name: "Back & shoulders", items: [["lat-pull", 1, "back", true], ["cable-row", 0.9, "back"], ["db-row", 0.4, "back"], ["shoulder-press", 1, "shoulders", true], ["reverse-pec", 0.15, "shoulders"], ["lateral", 0.2, "shoulders"]] },
  { name: "Legs", items: [["leg-press", 1, "legs", true], ["squat", 0.55, "legs"], ["leg-curl", 0.3, "legs"], ["leg-ext", 0.35, "legs"], ["lunge", 0.2, "legs"], ["calf", 0.6, "legs"]] },
  { name: "Glutes", items: [["hip-abduction", 0.8, "glutes"], ["hip-thrust-machine", 1, "glutes", true], ["leg-press-glute", 0.7, "legs"], ["back-ext", 0, "back"], ["face-pull", 0.15, "back"]] },
];
const DAYS_3_LOWER = { name: "Legs & glutes", items: [["leg-press", 1, "legs", true], ["squat", 0.55, "legs"], ["leg-curl", 0.3, "legs"], ["hip-thrust-machine", 1, "glutes", true], ["hip-abduction", 0.8, "glutes"], ["calf", 0.6, "legs"]] };
const DAYS_2 = [
  { name: "Upper body", items: [["chest-press", 1, "chest", true], ["bench-incline", 0.35, "chest"], ["lat-pull", 1, "back", true], ["cable-row", 0.9, "back"], ["shoulder-press", 1, "shoulders", true], ["curl", 1, "arms"]] },
  { name: "Lower body", items: [["leg-press", 1, "legs", true], ["squat", 0.55, "legs"], ["leg-curl", 0.3, "legs"], ["hip-thrust-machine", 1, "glutes", true], ["hip-abduction", 0.8, "glutes"], ["calf", 0.6, "legs"]] },
];
const DAY_1 = [{ name: "Full body", items: [["chest-press", 1, "chest", true], ["lat-pull", 1, "back", true], ["shoulder-press", 1, "shoulders", true], ["leg-press", 1, "legs", true], ["hip-thrust-machine", 1, "glutes", true], ["curl", 1, "arms"]] }];

export function splitPlan({ perWeek, parts = {} }) {
  const N = clamp(Math.round(perWeek) || 0, 1, 7);
  const template = N >= 4 ? DAYS_4 : N === 3 ? [DAYS_4[0], DAYS_4[1], DAYS_3_LOWER] : N === 2 ? DAYS_2 : DAY_1;
  const base = (part) => (Number(parts[part]?.kg) > 0 ? Number(parts[part].kg) : null);
  const stored = {
    sessions: template.map((day) => ({
      name: day.name,
      exercises: day.items.slice(0, SPLIT_MAX).map(([id, ratio, from, main]) => {
        const ex = exerciseById(id);
        const kg = ratio === 0 ? 0 : base(from) ? Math.max(2.5, round25(base(from) * ratio)) : null;
        const sets = main ? pyramid(4, kg) : Array.from({ length: 3 }, () => ({ reps: ex?.defaults?.reps ?? 12, kg }));
        return { id, sets };
      }),
    })),
  };
  const plan = hydratePlan(stored);
  return { ...plan, unused: N - plan.sessions.length };
}


// ---- A two-week plan ----
// Stored as { sessions, weeks?: [{ sessions }, { sessions }], start? }. `sessions` is always week 1 (so
// one-week plans stay the plain shape); `weeks` is there only for a longer plan, and `start` is the day
// it began, so week 1 and week 2 alternate from then.

/** The weeks of a stored plan, always at least one: [{ sessions }]. */
export const planWeeks = (stored) => (stored?.weeks?.length ? stored.weeks : [{ sessions: stored?.sessions || [] }]);

/** Which week of the plan today falls in (0-based), counting 7-day blocks from `start`. */
export function weekIndexFor(stored, today = new Date()) {
  const n = planWeeks(stored).length;
  if (n < 2 || !stored.start) return 0;
  const from = new Date(`${stored.start}T00:00:00`);
  const days = Math.floor((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - from) / 86400000);
  return days < 0 ? 0 : Math.floor(days / 7) % n;
}

/** A stored plan with week `i` replaced (week 1 is mirrored into `sessions`). */
export function withWeek(stored, i, sessions) {
  const weeks = planWeeks(stored).map((w, j) => (j === i ? { ...w, sessions } : w));
  return { ...stored, sessions: weeks[0].sessions, ...(weeks.length > 1 ? { weeks } : {}) };
}

/** Build a stored plan from weekly answers: one week -> plain, more -> weeks + a start date. */
export function planFromWeeks(weeks, start) {
  const list = weeks.map((sessions) => ({ sessions }));
  return list.length > 1 ? { sessions: list[0].sessions, weeks: list, start } : { sessions: list[0].sessions };
}


// ---- Weights from what you actually lift ----

/**
 * How an exercise compares to the lift a body part is measured by: 1 for that lift itself, 0.35 for an incline
 * dumbbell press against the chest press, and so on. null when it isn't one of the body part's usual lifts
 * (or is bodyweight, where a weight tells us nothing).
 */
export function mainEquivalent(part, exerciseId) {
  const lib = LIB[part];
  if (!lib) return null;
  if (exerciseId === lib.main) return 1;
  const found = lib.rest.find(([id, ratio]) => id === exerciseId && ratio > 0);
  return found ? found[1] : null;
}
