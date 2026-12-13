import { useMemo } from "react";
import { Dumbbell } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { useExerciseDay } from "../utils/useExerciseDay";
import { getTodayDate } from "../utils/nutritionTracker";
import { currentPlan } from "../utils/currentPlan";
import { todayWorkout } from "../utils/todayWorkout";
import { daySummary } from "../utils/planDisplay";
import { groupLogs, workoutDaysInWeek } from "../utils/workoutStats";
import { ROUTES } from "../routes";

/** Body: today's sets done against today's planned workout, and the days trained this week. */
export default function WorkoutWidget() {
  const { loaded, profile, dayExercises, exercises, burned } = useExerciseDay({ date: getTodayDate() });
  const { summary, name } = useMemo(() => {
    const plan = loaded ? currentPlan(profile, exercises).plan : null;
    const { session, name: n } = todayWorkout({ plan, profile, exercises, dayExercises, todayYmd: getTodayDate() });
    return { summary: daySummary(session, groupLogs(dayExercises)), name: n };
  }, [loaded, profile, exercises, dayExercises]);
  const days = workoutDaysInWeek(exercises);
  const { planned, done, total } = summary;
  const week = `${days} ${days === 1 ? "day" : "days"} this week`;
  const kcal = `${Math.round(burned)} kcal`;

  return (
    <HomeTile title="Body" icon={Dumbbell} tone="orange" to={ROUTES.body} loading={!loaded}
      value={planned ? done : total || (name ? "–" : "Rest")} unit={planned ? `of ${planned} sets` : total ? (total === 1 ? "set today" : "sets today") : name ? "sets today" : "day"}
      pct={planned ? Math.min(100, Math.round((done / planned) * 100)) : total ? 100 : 0} bar={planned && done >= planned ? "bg-emerald-500" : "bg-orange-500"}
      caption={planned ? (burned > 0 ? `${name} · ${kcal}` : name) : total ? `${kcal} · ${week}` : name ? `${name} · tap to start` : week} />
  );
}
