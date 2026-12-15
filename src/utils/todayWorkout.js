// Which planned workout is "today's", and its sets for today: the same choice the Workout page makes, so Home shows the same numbers.
import { adaptToday } from "./adaptToday.js";
import { plannerAnswers } from "./currentPlan.js";
import { scheduleFor, sessionDays, weekdayOf, mondayOf } from "./weekSchedule.js";
import { workoutDaysInWeek } from "./workoutStats.js";

/** The session index for today: the one you've started, else the plan's day for this weekday, else the next one not done this week. */
export function pickTodayIndex({ plan, dayExercises, exercises, schedule, today = new Date(), todayYmd }) {
  const n = plan?.sessions.length || 0;
  if (!n) return 0;
  const logged = new Set(dayExercises.map((e) => e.exerciseId));
  const overlap = plan.sessions.map((s) => s.exercises.filter((e) => logged.has(e.id)).length);
  if (Math.max(...overlap) > 0) return overlap.indexOf(Math.max(...overlap));
  const wd = schedule[weekdayOf(today)];
  if (wd !== undefined) return wd;
  return workoutDaysInWeek(exercises.filter((e) => e.date !== todayYmd), today) % n;
}

/** -> { session, name } for today (null session without a plan or when today's session was moved away). */
export function todayWorkout({ plan, profile, exercises, dayExercises, todayYmd, today = new Date() }) {
  if (!plan?.sessions.length) return { session: null, name: null };
  const shift = profile?.gym?.shift || null;
  const shifted = Boolean(shift && shift.week === mondayOf(today) && shift.count === plan.sessions.length);
  const schedule = scheduleFor(plan.sessions.length, shift, today);
  const restMoved = shifted && schedule[weekdayOf(today)] === undefined && dayExercises.length === 0;
  if (restMoved) return { session: null, name: null };
  const todayIndex = pickTodayIndex({ plan, dayExercises, exercises, schedule, today, todayYmd });
  const { session } = adaptToday({ plan, todayIndex, entries: exercises, perDay: plannerAnswers(profile).perDay, override: profile?.gym?.todayOverride || null, daysOverride: shifted ? sessionDays(schedule, plan.sessions.length) : null });
  return { session, name: plan.sessions[todayIndex].name };
}
