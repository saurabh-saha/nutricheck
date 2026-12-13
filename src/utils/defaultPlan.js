// The starting workout plan finishing onboarding creates for a person who has none (F-755). It uses the app's own planner (planFix.templatePlan,
// the same one the Body "Build one" flow falls back to) and saves exactly what a plan built by hand saves: workoutsPerWeek + gym { level, focus, perDay, start, plan }.
import { templatePlan, nearestPossible, startingWeights } from "./planFix.js";
import { dehydratePlan, hydratePlan } from "./gymPlan.js";
import { WEEKDAYS } from "./planRules.js";

const pad = (n) => String(n).padStart(2, "0");
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * The planner answers for a new person. Nothing about experience or equipment is asked, so: beginner, balanced, 3 sessions a week (Mon, Wed, Fri:
 * never back to back), shorter days (4 exercises) from 60 on. Safe defaults for anything missing.
 */
export function defaultPlanAnswers(profile) {
  const age = Number(profile?.age);
  const perDay = age >= 60 ? 4 : 5;
  return nearestPossible({ perWeek: 3, level: "new", focus: "balanced", perDay });
}

/** Has a plan the person made or was given, or turned the plan off (0 a week)? Then nothing is created. */
export const hasPlanOrOptedOut = (profile) =>
  Boolean(profile?.gym?.plan?.sessions?.length) || profile?.workoutsPerWeek === 0 || Boolean(profile?.defaultPlanDismissed) || Boolean(profile?.defaultPlan);

/**
 * The profile fields for the default plan, or null when none should be made (a plan exists, the person turned it off or deleted the starting plan,
 * or one was already made). Never overwrites: the caller spreads the result over the profile only when it is not null.
 */
export function defaultPlanFields(profile, now = new Date()) {
  if (hasPlanOrOptedOut(profile)) return null;
  const a = defaultPlanAnswers(profile);
  const { kg } = startingWeights({ logged: {}, exact: {}, bodyweight: profile?.weight, sex: profile?.sex, level: a.level });
  const plan = a.perWeek ? templatePlan({ ...a, kg }) : null;
  if (!plan?.sessions?.length) return null;
  return {
    workoutsPerWeek: plan.sessions.length,
    gym: { level: a.level, focus: a.focus, perDay: a.perDay, start: today(now), plan: dehydratePlan(hydratePlan(plan)) },
    defaultPlan: true,
    defaultPlanPending: false,
  };
}

/** "3 sessions a week (Mon, Wed, Fri), beginner" for the onboarding row. */
export function planRowText(fields) {
  const n = fields?.gym?.plan?.sessions?.length || 0;
  if (!n) return "";
  const days = WEEKDAYS[n];
  const level = { new: "beginner", some: "some experience", regular: "experienced" }[fields.gym.level] || "beginner";
  return `${n} ${n === 1 ? "session" : "sessions"} a week${days ? ` (${days.join(", ")})` : ""}, ${level}`;
}
