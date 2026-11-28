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
export const PART_LABEL = { chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms", legs: "Legs", glutes: "Glutes" };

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
  chest: { main: "bench", rest: [["bench-incline", 0.35], ["fly", 0.2], ["pushup", 0], ["cable-cross", 0.25]] },
  back: { main: "lat-pull", rest: [["cable-row", 0.9], ["bent-row", 0.8], ["db-row", 0.4], ["pullup", 0]] },
  shoulders: { main: "ohp", rest: [["lateral", 0.2], ["rear-delt", 0.15], ["front-raise", 0.2]] },
  arms: { main: "curl", rest: [["pushdown", 1.2], ["hammer", 0.9], ["skull", 0.8]] },
  legs: { main: "leg-press", rest: [["squat", 0.55], ["rdl", 0.5], ["leg-curl", 0.3], ["lunge", 0.2], ["calf", 0.6]] },
  glutes: { main: "hip-thrust", rest: [["glute-bridge", 0.8], ["cable-kickback", 0.2], ["hip-abduction", 0.8]] },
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

// Pick `f` of the `N` sessions for one body part: as far apart as possible, then with its own kind
// (upper with upper, lower with lower, so days read as Upper / Lower), then the quietest ones.
function pickDays(N, f, load, kind, kinds) {
  let best = null;
  const walk = (start, chosen) => {
    if (chosen.length === f) {
      const gaps = chosen.map((d, i) => (i === chosen.length - 1 ? chosen[0] + N - d : chosen[i + 1] - d));
      const affinity = chosen.reduce((t, d) => t + (kinds[d][kind] || 0) - (kinds[d][kind === "upper" ? "lower" : "upper"] || 0), 0);
      const score = [Math.min(...gaps), affinity, -chosen.reduce((t, d) => t + load[d], 0)];
      const better = !best || score.some((v, i) => (best.score.slice(0, i).every((w, j) => w === score[j]) && v > best.score[i]));
      if (better) best = { chosen: [...chosen], score };
      return;
    }
    for (let d = start; d < N; d++) walk(d + 1, [...chosen, d]);
  };
  walk(0, []);
  return best ? best.chosen : [];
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
 * `kg` is the weight you use now for the part's main lift (or empty); the rest follow from it.
 */
export function buildPlan({ perWeek, level = "some", focus = "balanced", parts = {} }) {
  const N = clamp(Math.round(perWeek) || 0, 0, 7);
  if (!N) return null;
  const target = weeklySets({ level, focus });
  const sessions = Array.from({ length: N }, () => ({ parts: [] }));
  const load = Array(N).fill(0);
  const kinds = Array.from({ length: N }, () => ({ upper: 0, lower: 0 }));
  const placed = {};
  [...PARTS].sort((a, b) => (Number(parts[b]?.days) || 0) - (Number(parts[a]?.days) || 0)).forEach((p) => {
    const f = clamp(Math.round(Number(parts[p]?.days) || 0), 0, N);
    if (!f) return;
    const kind = LOWER.includes(p) ? "lower" : "upper";
    pickDays(N, f, load, kind, kinds).forEach((d, k) => { sessions[d].parts.push({ part: p, k, f }); load[d] += 1; kinds[d][kind] += 1; });
    placed[p] = f;
  });

  const total = {};
  // A training day nothing landed on isn't a workout: the plan is as long as the days that have work in them.
  const out = sessions.filter((s) => s.parts.length).map((s) => {
    const exercises = [];
    PARTS.filter((p) => s.parts.some((x) => x.part === p)).forEach((p) => {
      const { k, f } = s.parts.find((x) => x.part === p);
      const sets = clamp(Math.round(target[p] / f), 2, 8);
      // A day with four or more body parts keeps to one exercise each, so it stays a workout, not a marathon.
      const n = s.parts.length >= 4 ? 1 : Math.min(3, Math.ceil(sets / MAX_SETS));
      const lib = LIB[p];
      const others = lib.rest.map((r, i) => lib.rest[(i + k) % lib.rest.length]); // rotate between sessions for variety
      const chosen = [[lib.main, 1], ...others.slice(0, n - 1)];
      const kg = Number(parts[p]?.kg) > 0 ? Number(parts[p].kg) : null;
      chosen.forEach(([id, ratio], i) => {
        const ex = exerciseById(id);
        const mine = Math.min(MAX_SETS, Math.floor(sets / chosen.length) + (i < sets % chosen.length ? 1 : 0));
        const working = ratio === 0 ? 0 : kg ? Math.max(2.5, round25(kg * ratio)) : null;
        // The main lift pyramids; the rest are straight sets at their own weight.
        const detail = i === 0
          ? pyramid(mine, working)
          : Array.from({ length: mine }, () => ({ reps: 12, kg: working }));
        exercises.push({ id, name: ex?.name ?? id, part: p, sets: mine, reps: i === 0 ? 10 : 12, kg: working, setsDetail: detail, pyramid: i === 0 && mine > 1 });
        total[p] = (total[p] || 0) + mine;
      });
    });
    return { name: nameSession(s.parts.map((x) => x.part)), parts: [...new Set(s.parts.map((x) => x.part))], exercises };
  });
  // Same name twice (two "Lower body" days): A and B.
  const seen = {};
  out.forEach((s) => { seen[s.name] = (seen[s.name] || 0) + 1; });
  const idx = {};
  out.forEach((s) => { if (seen[s.name] > 1) { idx[s.name] = (idx[s.name] || 0) + 1; s.name += ` ${String.fromCharCode(64 + idx[s.name])}`; } });
  return { sessions: out, weeklySets: total, days: placed, unused: N - out.length };
}

/** Planned total weight lifted (kg x reps over every set) per body part for the week. 0 where no weight is known. */
export function plannedVolume(plan) {
  const out = {};
  (plan?.sessions || []).forEach((sess) => sess.exercises.forEach((e) => {
    out[e.part] = (out[e.part] || 0) + e.setsDetail.reduce((t, x) => t + (x.kg || 0) * x.reps, 0);
  }));
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v)]));
}
