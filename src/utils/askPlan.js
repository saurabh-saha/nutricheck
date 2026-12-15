// Today's planned workout for the chat: the same choice the Body page and Home tile make (src/utils/todayWorkout.js), as short lines.
import { loadProfile, saveProfile } from "./profile";
import { currentPlan, plannerAnswers, weightsFor } from "./currentPlan";
import { todayWorkout } from "./todayWorkout";
import { getTodayDate } from "./nutritionTracker";
import { partWeek } from "./workoutStats";
import { PARTS, PART_LABEL, dehydratePlan, hydratePlan, plannedVolume, planWeeks, weekIndexFor } from "./gymPlan";
import { checkPlanChange } from "./askPlanEdit";

const line = (e) => `${e.name}, ${e.sets} sets of ${e.reps}${Number(e.kg) > 0 ? ` at ${e.kg} kg` : ""}`;

/** -> { name, exercises: [text] } or null (no plan, or a rest day). `exercises` is the logged exercise list. */
export async function plannedToday(exercises = []) {
  try {
    const profile = await loadProfile();
    const plan = currentPlan(profile, exercises).plan;
    const today = getTodayDate();
    const { session, name } = todayWorkout({ plan, profile, exercises, dayExercises: exercises.filter((e) => e.date === today), todayYmd: today });
    return session?.exercises?.length ? { name: name || "Workout", exercises: session.exercises.map(line), ids: session.exercises.map((e) => e.id) } : null;
  } catch {
    return null;
  }
}

/** Keeps a workout the person agreed to in the chat for today only (profile.gym.todayOverride); the saved plan is not touched. */
export async function saveTodayPlan(plan, date = getTodayDate()) {
  const profile = (await loadProfile()) || {};
  const exercises = plan.exercises.map((e) => ({ id: e.id, sets: Array.from({ length: e.sets }, () => ({ reps: e.reps, kg: e.kg ?? null })) }));
  await saveProfile({ ...profile, gym: { ...(profile.gym || {}), todayOverride: { date, exercises } } });
}

/** This week (Monday to Sunday) by body part: [{ part, done, planned, days }], the same counts as the Body page. */
export async function weekProgress(exercises = []) {
  try {
    const profile = await loadProfile();
    const plan = currentPlan(profile, exercises).plan;
    const done = partWeek(exercises, PARTS);
    return PARTS.map((p) => {
      const planned = plan?.weeklySets?.[p] || 0;
      const d = done[p] || { sets: 0, days: 0 };
      return planned || d.sets ? { part: PART_LABEL[p], done: d.sets, planned, days: d.days } : null;
    }).filter(Boolean);
  } catch {
    return [];
  }
}

/** What the Body page's "This week" card needs, for the chat: { plan: { days, weeklySets }, week, volumes, weekLabel } or null. */
export async function weekCard(exercises = []) {
  try {
    const profile = await loadProfile();
    const { plan, weekLabel } = currentPlan(profile, exercises);
    if (!plan) return null;
    return { plan: { days: plan.days, weeklySets: plan.weeklySets }, week: partWeek(exercises, PARTS), volumes: plannedVolume(plan), weekLabel };
  } catch {
    return null;
  }
}

/** The saved plan, short, so the chat knows which day trains what: [{ name, exercises: [{ id, name, sets, reps, kg }] }]. */
export async function savedPlan(exercises = []) {
  try {
    const profile = await loadProfile();
    const plan = currentPlan(profile, exercises).plan;
    return (plan?.sessions || []).map((s) => ({ name: s.name, exercises: s.exercises.map((e) => ({ id: e.id, name: e.name, sets: e.sets, reps: e.reps, kg: e.kg || null })) }));
  } catch {
    return [];
  }
}

/** The planner settings the limits depend on: { perWeek, level, focus, perDay }. */
export async function planSettings() {
  try { return plannerAnswers(await loadProfile()); } catch { return null; }
}

// The plan as stored (what the planner saves), and the settings its rules use.
async function storedPlan(exercises) {
  const profile = (await loadProfile()) || {};
  const own = profile.gym?.plan?.sessions?.length ? profile.gym.plan : null;
  return { profile, stored: own || dehydratePlan(currentPlan(profile, exercises).plan), answers: plannerAnswers(profile) };
}

/** A new day's lifts start at the weight the plan already uses for them, else the app's estimate for this person. */
function withStartingWeights(addDay, stored, profile, exercises) {
  if (!addDay?.length) return addDay ?? null;
  const known = {};
  stored.sessions.forEach((d) => d.exercises.forEach((e) => { const kg = e.sets[e.sets.length - 1]?.kg; if (kg > 0) known[e.id] = kg; }));
  const guess = (() => { try { return weightsFor(profile, exercises).kg || {}; } catch { return {}; } })();
  return addDay.map((e) => ({ ...e, kg: e.kg > 0 ? e.kg : known[e.id] ?? (guess[e.id] > 0 ? guess[e.id] : null) }));
}

/** The week card for the plan as it WOULD be after an option: { plan, week, volumes, weekLabel } or null. */
export async function previewWeek(option, exercises = []) {
  try {
    const { profile, stored, answers } = await storedPlan(exercises);
    const r = checkPlanChange(stored, option.changes || [], { ...answers, ...(option.perDay ? { perDay: option.perDay } : {}) }, new Date(), withStartingWeights(option.addDay, stored, profile, exercises));
    if (!r.ok) return null;
    const after = hydratePlan({ sessions: planWeeks(r.plan)[weekIndexFor(r.plan, new Date())].sessions });
    return { plan: { days: after.days, weeklySets: after.weeklySets }, week: partWeek(exercises, PARTS), volumes: plannedVolume(after), weekLabel: "after this change" };
  } catch {
    return null;
  }
}

/** Keeps the options that fit the planner's rules for the plan the person really has (the server checked a summary of it). */
export async function checkedOptions(options, exercises = []) {
  try {
    const { profile, stored, answers } = await storedPlan(exercises);
    const ok = (options || []).filter((o) => checkPlanChange(stored, o.changes, { ...answers, ...(o.perDay ? { perDay: o.perDay } : {}) }, new Date(), withStartingWeights(o.addDay, stored, profile, exercises)).ok);
    return Promise.all(ok.map(async (o) => ({ ...o, preview: await previewWeek(o, exercises) })));
  } catch {
    return [];
  }
}

/** Saves a plan change the person agreed to: the saved plan itself changes, so the weekly sets per muscle (the Body page goals) follow. Returns how many exercises changed. */
export async function savePlanChanges(changes, exercises = [], { perDay = null, addDay = null } = {}) {
  const { profile, stored, answers } = await storedPlan(exercises);
  const day = withStartingWeights(addDay, stored, profile, exercises);
  const r = checkPlanChange(stored, changes, { ...answers, ...(perDay ? { perDay } : {}) }, new Date(), day);
  if (!r.done.length && !r.changed) throw new Error("I couldn't find that day or exercise in your plan. Change it from Body > Plan.");
  if (r.added.length) throw new Error(`That would break the plan rules: ${r.added[0]}. Ask me for another way.`);
  const { plan } = r;
  await saveProfile({
    ...profile,
    workoutsPerWeek: addDay?.length ? plan.sessions.length : Number.isInteger(profile.workoutsPerWeek) ? profile.workoutsPerWeek : plan.sessions.length,
    gym: { ...(profile.gym || {}), ...(perDay ? { perDay } : {}), start: profile.gym?.start || getTodayDate(), plan },
  });
  return r.done.length;
}
