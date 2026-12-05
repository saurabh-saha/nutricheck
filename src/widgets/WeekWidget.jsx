import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import MuscleProgress from "../components/MuscleProgress";
import { MuscleProgressSkeleton } from "../components/skeletons";
import { useExerciseDay } from "../utils/useExerciseDay";
import { getTodayDate } from "../utils/nutritionTracker";
import { currentPlan } from "../utils/currentPlan";
import { partWeek } from "../utils/workoutStats";
import { PARTS, plannedVolume } from "../utils/gymPlan";

/** This week by body part (sets done of planned): the weekly tracker Home always had. Tap a part to open Workout. */
export default function WeekWidget() {
  const navigate = useNavigate();
  const { loaded, profile, exercises } = useExerciseDay({ date: getTodayDate() });
  const { plan, weekLabel } = useMemo(() => currentPlan(profile, exercises), [profile, exercises]);
  const week = useMemo(() => partWeek(exercises, PARTS), [exercises]);
  const volumes = useMemo(() => plannedVolume(plan), [plan]);

  if (!loaded) return <MuscleProgressSkeleton />;
  if (!plan) {
    return <section aria-label="This week by body part" className="rounded-2xl border border-gray-200 bg-white p-3 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">No weekly plan yet. Open the Gym planner to build one.</section>;
  }
  return <MuscleProgress plan={plan} week={week} volumes={volumes} filter="all" weekLabel={weekLabel} hint="Tap a body part to open Workout" onFilter={() => navigate("/workout")} />;
}
