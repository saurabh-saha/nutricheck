// The plan a person is on this week: the one saved from the Gym Planner (as generated or edited), or our own
// plan for their answers. Weights come from the log, or are estimated from body weight until there is one.
// Plans run in 4-week blocks from the day they were saved: three weeks building, then a lighter week.
import { hydratePlan, planWeeks, weekIndexFor } from "./gymPlan.js";
import { deriveBaseWeights } from "./workoutStats.js";
import { DAYS_BY_LEVEL } from "./planRules.js";
import { templatePlan, finalPlan, nearestPossible, startingWeights, loggedPerExercise, blockWeek, deloadPlan, BLOCK_WEEKS } from "./planFix.js";

/** The answers from a profile, moved into what we make plans for (an old 1 day becomes 2, 7 the level's most). */
export function plannerAnswers(profile) {
  const level = ["new", "some", "regular"].includes(profile?.gym?.level) ? profile.gym.level : "some";
  const focus = ["balanced", "upper", "lower"].includes(profile?.gym?.focus) ? profile.gym.focus : "balanced";
  const raw = Number.isInteger(profile?.workoutsPerWeek) ? profile.workoutsPerWeek : 4;
  const [lo, hi] = DAYS_BY_LEVEL[level];
  const perDay = [4, 5, 6].includes(profile?.gym?.perDay) ? profile.gym.perDay : 6;
  return nearestPossible({ perWeek: raw === 0 ? 0 : Math.min(hi, Math.max(lo, raw)), level, focus, perDay });
}

/** Main-lift weights for a profile: the log first, then estimates from body weight. */
export const weightsFor = (profile, exercises = []) =>
  startingWeights({ logged: deriveBaseWeights(exercises), exact: loggedPerExercise(exercises), bodyweight: profile?.weight, sex: profile?.sex, level: plannerAnswers(profile).level });

/** "Week 2 of 4" and whether this is the lighter week, from the day the plan was saved. */
export function blockLabel(start, today = new Date()) {
  if (!start) return { week: 0, deload: false, label: "" };
  const w = blockWeek(start, today);
  return { week: w, deload: w === BLOCK_WEEKS - 1, label: w === BLOCK_WEEKS - 1 ? `Week ${w + 1} of ${BLOCK_WEEKS} · lighter week` : `Week ${w + 1} of ${BLOCK_WEEKS}` };
}

/**
 * -> { plan, weekLabel, deload }. The plan is null only when the profile says 0 workouts a week.
 * A generated plan saved before today's rules is repaired on the way (one you edited yourself is left as it is).
 */
export function currentPlan(profile, exercises = [], today = new Date()) {
  const answers = plannerAnswers(profile);
  const { kg } = weightsFor(profile, exercises);
  const own = profile?.gym?.plan;
  const block = blockLabel(profile?.gym?.start, today);
  let stored = null, extra = "";
  if (own?.sessions?.length) {
    const weeks = planWeeks(own);
    const i = weekIndexFor(own, today);
    let sessions = weeks[i].sessions;
    // A generated plan always goes through the repair with your current weights (what you log keeps it up to date).
    if (!own.edited) sessions = finalPlan({ sessions }, { ...answers, perWeek: answers.perWeek || sessions.length, kg }).plan?.sessions || sessions;
    stored = { sessions };
    extra = weeks.length > 1 ? `Week ${i + 1} of ${weeks.length}` : "";
  } else if (answers.perWeek) {
    stored = templatePlan({ ...answers, kg });
  }
  if (!stored) return { plan: null, weekLabel: "", deload: false };
  if (block.deload) stored = deloadPlan(stored);
  // The plan onboarding made (F-755) is called a starting plan until the person edits it.
  const starting = profile?.defaultPlan && !own?.edited ? "Starting plan · " : "";
  return { plan: hydratePlan(stored), weekLabel: block.label || extra ? `${starting}${block.label || extra}` : starting.replace(/ · $/, ""), deload: block.deload };
}
