// The plan a person is on this week: the one saved in their profile (as generated or edited), or our standard split
// at the weights from their log. A two-week plan alternates its weeks from the day it was made.
import { buildPlan, hydratePlan, planWeeks, weekIndexFor, PARTS } from "./gymPlan.js";
import { deriveBaseWeights } from "./workoutStats.js";

/**
 * -> { plan, weekLabel }. Without exercise goals in the profile it is the standard 4-day split; the plan is
 * null only when the profile says 0 workouts a week.
 */
export function currentPlan(profile, exercises = []) {
  const own = profile?.gym?.plan;
  if (own?.sessions?.length) {
    const weeks = planWeeks(own);
    const i = weekIndexFor(own);
    return { plan: hydratePlan({ sessions: weeks[i].sessions }), weekLabel: weeks.length > 1 ? `Week ${i + 1} of ${weeks.length}` : "" };
  }
  const kg = deriveBaseWeights(exercises);
  return {
    plan: buildPlan({ perWeek: Number.isInteger(profile?.workoutsPerWeek) ? profile.workoutsPerWeek : 4, style: "split", parts: Object.fromEntries(PARTS.map((p) => [p, { days: 1, kg: kg[p] }])) }),
    weekLabel: "",
  };
}
