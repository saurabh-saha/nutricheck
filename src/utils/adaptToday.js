// Today's workout, adjusted to the week so far. The plan says what the whole week should hold; this makes
// today's list what is still needed to finish it:
//   - a body part you already trained this week (ahead of the plan) gets fewer sets today, if the days after
//     today still cover the rest of the week;
//   - a body part you're behind on gets sets added today, so the week still adds up (never a muscle you
//     trained hard yesterday, and never past the day's limits).
import { exerciseById } from "./exercises.js";
import { hydratePlan } from "./gymPlan.js";
import { setsOf } from "./exercises.js";
import { partOf, muscleOf, WEEKDAYS, COMPOUND, limitsFor } from "./planRules.js";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEK_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Used before "sets": "back sets", "shoulder sets", "arm sets".
const NOUN = { chest: "chest", back: "back", shoulders: "shoulder", arms: "arm", legs: "leg", glutes: "glute", core: "core" };
const LABEL = { chest: "Chest", back: "Back", shoulders: "Shoulders", arms: "Arms", legs: "Legs", glutes: "Glutes", core: "Core" };

const partOfEntry = (e) => partOf(e.exerciseId) || (LABEL[e.category] && e.category !== "core" ? e.category : null);
const setCount = (e) => setsOf(e.amount || {}).filter((x) => x.reps > 0).length;

/**
 * plan: a hydrated plan ({ sessions: [{ name, parts, exercises: [{ id, name, part, sets, reps, kg, setsDetail }] }] })
 * todayIndex: which session is today's   entries: the exercise log   perDay: most exercises a day
 * -> { session (same shape, adjusted), changes: [plain sentences] }
 */
export function adaptToday({ plan, todayIndex, entries = [], today = new Date(), perDay = 6, daysOverride = null, override = null }) {
  const session = plan?.sessions?.[todayIndex];
  if (!session) return { session: null, changes: [] };
  // A swap the person agreed to in the chat for today only ({ date, exercises: [{ id, sets: [{ reps, kg }] }] }): shown as it is, not adjusted again.
  if (override?.date === ymd(today) && override.exercises?.length) {
    const swapped = hydratePlan({ sessions: [{ name: session.name, exercises: override.exercises }] }).sessions[0];
    if (swapped) return { session: swapped, changes: ["Swapped for today."] };
  }
  const L = limitsFor(perDay);
  const todayYmd = ymd(today);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const mondayYmd = ymd(monday);
  const yesterday = ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1));

  // This week before today: sets per body part, the exercises done, and what was trained hard yesterday.
  const before = entries.filter((e) => e.kind === "reps" && e.date >= mondayYmd && e.date < todayYmd);
  const doneBefore = {}, doneIds = new Set(), yesterdayMuscles = {};
  before.forEach((e) => {
    const p = partOfEntry(e); if (!p) return;
    doneBefore[p] = (doneBefore[p] || 0) + setCount(e);
    doneIds.add(e.exerciseId);
    if (e.date === yesterday) { const m = muscleOf(e.exerciseId); yesterdayMuscles[m] = (yesterdayMuscles[m] || 0) + setCount(e); }
  });
  // Sets of each exercise already logged today: today's list never shrinks below them (the plan must not take back what was done).
  const doneToday = {};
  entries.filter((e) => e.kind === "reps" && e.date === todayYmd).forEach((e) => { doneToday[e.exerciseId] = (doneToday[e.exerciseId] || 0) + setCount(e); });
  const daysDoneBy = (p) => [...new Set(before.filter((e) => partOfEntry(e) === p).map((e) => DAY_NAMES[new Date(`${e.date}T00:00:00`).getDay()]))];

  // The week by body part, and what the days after today still plan.
  // Each session's weekday: the plan's, or this week's after a workout was moved (a missed one has none).
  const days = daysOverride || WEEKDAYS[plan.sessions.length];
  const todayPos = WEEK_ORDER.indexOf(DAY_NAMES[today.getDay()]);
  const isLater = (i) => (days ? WEEK_ORDER.indexOf(days[i]) > todayPos : i > todayIndex);
  const week = {}, later = {};
  plan.sessions.forEach((s, i) => s.exercises.forEach((e) => {
    week[e.part] = (week[e.part] || 0) + e.sets;
    if (i !== todayIndex && isLater(i)) later[e.part] = (later[e.part] || 0) + e.sets;
  }));

  // Start from today's plan; work out each part's sets for today.
  const exercises = session.exercises.map((e) => ({ ...e, setsDetail: [...e.setsDetail] }));
  const todayBy = (p) => exercises.filter((e) => e.part === p).reduce((t, e) => t + e.setsDetail.length, 0);
  const parts = [...new Set([...Object.keys(week)])];
  const changes = [];

  // Ahead: fewer sets (exercises you already did this week go first).
  parts.forEach((p) => {
    const need = Math.max(0, (week[p] || 0) - (doneBefore[p] || 0) - (later[p] || 0));
    let cut = todayBy(p) - need;
    if (cut <= 0) return;
    const was = todayBy(p);
    const order = exercises.filter((e) => e.part === p).sort((a, b) => doneIds.has(b.id) - doneIds.has(a.id) || COMPOUND.includes(a.id) - COMPOUND.includes(b.id));
    for (const e of order) {
      while (cut > 0 && e.setsDetail.length > (doneToday[e.id] || 0)) { e.setsDetail.pop(); cut -= 1; }
      if (cut <= 0) break;
    }
    const now = todayBy(p);
    const when = daysDoneBy(p);
    const why = `${was - now} fewer ${NOUN[p]} set${was - now === 1 ? "" : "s"} today: you did ${doneBefore[p]} already${when.length ? ` (${when.join(", ")})` : ""}.`;
    exercises.filter((e) => e.part === p && e.setsDetail.length).forEach((e) => { e.adjust = { kind: "less", text: why }; });
    changes.push(now === 0
      ? `${LABEL[p]}: done for the week${when.length ? ` (${when.join(", ")})` : ""}, so none today.`
      : `${LABEL[p]}: ${was - now} fewer set${was - now === 1 ? "" : "s"}, you did ${doneBefore[p]} already${when.length ? ` (${when.join(", ")})` : ""}.`);
  });

  // Behind: add sets, on this day's exercises first, then the part's exercises from other days of the plan.
  const daySets = () => exercises.reduce((t, e) => t + e.setsDetail.length, 0);
  const muscleSets = (m) => exercises.filter((e) => muscleOf(e.id) === m).reduce((t, e) => t + e.setsDetail.length, 0);
  const live = () => exercises.filter((e) => e.setsDetail.length);
  parts.forEach((p) => {
    let add = (week[p] || 0) - (doneBefore[p] || 0) - (later[p] || 0) - todayBy(p);
    if (add <= 0) return;
    const was = todayBy(p);
    const before = new Map(exercises.filter((e) => e.part === p).map((e) => [e, e.setsDetail.length]));
    const rested = (id) => (yesterdayMuscles[muscleOf(id)] || 0) < 3; // 48 hours: not after a hard day yesterday
    const room = (id) => daySets() < L.daySets[1] && muscleSets(muscleOf(id)) < L.muscleDay;
    for (const e of exercises.filter((x) => x.part === p)) {
      while (add > 0 && e.setsDetail.length && e.setsDetail.length < L.exerciseSets[1] && rested(e.id) && room(e.id)) {
        e.setsDetail.push({ ...e.setsDetail[e.setsDetail.length - 1] }); add -= 1;
      }
    }
    // The part's exercises from the other days, the ones not done this week first.
    const pool = plan.sessions.flatMap((s, i) => (i === todayIndex ? [] : s.exercises.filter((e) => e.part === p)))
      .filter((e, i, l) => l.findIndex((x) => x.id === e.id) === i && !exercises.some((x) => x.id === e.id && x.setsDetail.length))
      .sort((a, b) => doneIds.has(a.id) - doneIds.has(b.id));
    for (const e of pool) {
      if (add <= 0 || live().length >= L.dayExercises[1] || !rested(e.id) || !room(e.id)) continue;
      const n = Math.min(add, L.exerciseSets[1], L.daySets[1] - daySets(), L.muscleDay - muscleSets(muscleOf(e.id)));
      if (n < L.exerciseSets[0]) continue; // a real exercise: at least 3 sets
      const base = e.setsDetail[0] || { reps: e.reps, kg: e.kg };
      const existing = exercises.find((x) => x.id === e.id);
      const sets = Array.from({ length: n }, () => ({ reps: e.pyramid ? 10 : base.reps, kg: e.pyramid ? e.setsDetail[Math.min(2, e.setsDetail.length - 1)]?.kg ?? base.kg : base.kg }));
      if (existing) existing.setsDetail = sets; else exercises.push({ ...e, setsDetail: sets, added: true });
      add -= n;
    }
    const now = todayBy(p);
    const sets = (n) => `${n} set${n === 1 ? "" : "s"}`;
    const probe = exercises.find((x) => x.part === p)?.id || pool[0]?.id;
    if (now > was) {
      const why = `${now - was} ${NOUN[p]} set${now - was === 1 ? "" : "s"} added to catch up on the week${add > 0 ? ` (${sets(add)} more later)` : ""}.`;
      exercises.filter((e) => e.part === p && e.setsDetail.length > (before.get(e) ?? 0)).forEach((e) => { e.adjust = { kind: "more", text: why }; });
      changes.push(`${LABEL[p]}: ${sets(now - was)} added to catch up on the week${add > 0 ? ` (${sets(add)} more later)` : ""}.`);
    }
    else if (add > 0 && probe && !rested(probe)) changes.push(`${LABEL[p]}: ${sets(add)} behind, but trained hard yesterday, so it waits for your next workout.`);
    else if (add > 0) changes.push(`${LABEL[p]}: ${sets(add)} behind, and today is full. Your next workouts pick it up.`);
  });

  // A free slot (fewer exercises than your most a day): bring work forward from a later workout, so today is
  // still a full session and that day gets lighter (it adjusts itself when it comes). Only muscles rested since
  // yesterday, and not ones the very next workout trains hard if that is tomorrow.
  const tomorrow = WEEK_ORDER[(todayPos + 1) % 7];
  const nextIdx = plan.sessions.findIndex((_, i) => i !== todayIndex && days && days[i] === tomorrow);
  const hardTomorrow = new Set(nextIdx >= 0 ? plan.sessions[nextIdx].exercises.filter((e) => e.sets >= 3).map((e) => muscleOf(e.id)) : []);
  const laterDays = plan.sessions.map((s, i) => ({ s, i })).filter(({ i }) => i !== todayIndex && isLater(i))
    .sort((a, b) => b.s.exercises.reduce((t, e) => t + e.sets, 0) - a.s.exercises.reduce((t, e) => t + e.sets, 0)); // the heaviest day first
  for (const { s: later, i } of laterDays) {
    for (const e of [...later.exercises].sort((a, b) => COMPOUND.includes(a.id) - COMPOUND.includes(b.id))) { // small moves first
      if (live().length >= L.dayExercises[1]) break;
      const m = muscleOf(e.id);
      const sets = Math.min(e.sets, L.exerciseSets[1]);
      if (exercises.some((x) => x.id === e.id && x.setsDetail.length) || (yesterdayMuscles[m] || 0) >= 3 || hardTomorrow.has(m)) continue;
      if (daySets() + sets > L.daySets[1] || muscleSets(m) + sets > L.muscleDay || sets < L.exerciseSets[0]) continue;
      const day = days ? days[i] : "a later day";
      exercises.push({ ...e, setsDetail: e.setsDetail.slice(0, sets).map((x) => ({ ...x })), adjust: { kind: "ahead", text: `Brought forward from ${day} so today is a full workout. ${day} will be lighter.` } });
      changes.push(`${e.name}: brought forward from ${day}.`);
    }
  }

  // Big lifts first; tidy each exercise's numbers from its sets.
  const kept = live().map((e) => ({ ...e, sets: e.setsDetail.length, reps: e.setsDetail[0].reps, kg: e.setsDetail[0].kg, pyramid: e.setsDetail.some((x) => x.reps !== e.setsDetail[0].reps) }));
  const ordered = [...kept.filter((e) => COMPOUND.includes(e.id)), ...kept.filter((e) => !COMPOUND.includes(e.id))];
  return {
    session: { ...session, exercises: ordered, parts: [...new Set(ordered.map((e) => e.part))].filter((p) => p !== "core" && LABEL[p]) },
    changes,
  };
}

export const exerciseName = (id) => exerciseById(id)?.name ?? id;
