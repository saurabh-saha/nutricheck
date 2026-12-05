import { Dumbbell } from "lucide-react";
import HomeWidget, { WidgetStat } from "../components/HomeWidget";
import { useExerciseDay } from "../utils/useExerciseDay";
import { getTodayDate } from "../utils/nutritionTracker";
import { workoutDaysInWeek, dayStreak } from "../utils/workoutStats";

/** Workout: what you did today and how many days this week. */
export default function WorkoutWidget() {
  const { loaded, dayExercises, exercises, burned } = useExerciseDay({ date: getTodayDate() });
  const count = dayExercises.length;
  const days = workoutDaysInWeek(exercises);
  const streak = dayStreak(exercises);
  const week = `${days} ${days === 1 ? "day" : "days"} this week`;

  return (
    <HomeWidget title="Workout" icon={Dumbbell} tone="orange" to="/workout" loading={!loaded}>
      {count
        ? <WidgetStat value={count} unit={count === 1 ? "exercise today" : "exercises today"} pct={Math.min(100, Math.round((days / 4) * 100))} tone="bg-orange-500"
            caption={`${Math.round(burned)} kcal burned · ${week}${streak > 1 ? ` · ${streak} day streak` : ""}`} />
        : <WidgetStat value="Rest or not yet" pct={Math.min(100, Math.round((days / 4) * 100))} tone="bg-orange-500"
            caption={days ? `${week} · tap to log today` : "Tap to log your first workout"} />}
    </HomeWidget>
  );
}
