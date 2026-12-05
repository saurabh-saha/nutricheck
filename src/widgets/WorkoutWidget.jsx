import { useMemo } from "react";
import { Dumbbell } from "lucide-react";
import HomeWidget, { WidgetStat } from "../components/HomeWidget";
import { useExerciseDay } from "../utils/useExerciseDay";
import { getTodayDate } from "../utils/nutritionTracker";
import { currentPlan } from "../utils/currentPlan";
import { plannerToday } from "../utils/homeSummary";
import { daySummary } from "../utils/planDisplay";
import { groupLogs, workoutDaysInWeek } from "../utils/workoutStats";

/** Workout: today's sets done against today's planned workout, and the days trained this week. */
export default function WorkoutWidget() {
  const { loaded, profile, dayExercises, exercises, burned } = useExerciseDay({ date: getTodayDate() });
  const { summary, name } = useMemo(() => {
    const plan = loaded ? currentPlan(profile, exercises).plan : null;
    const t = plannerToday(plan, profile?.gym?.shift || null);
    const session = t.index !== null ? plan.sessions[t.index] : null;
    return { summary: daySummary(session, groupLogs(dayExercises)), name: session?.name ?? null };
  }, [loaded, profile, exercises, dayExercises]);
  const days = workoutDaysInWeek(exercises);
  const week = `${days} ${days === 1 ? "day" : "days"} this week`;
  const { planned, done, total } = summary;

  return (
    <HomeWidget title="Workout" icon={Dumbbell} tone="orange" to="/workout" loading={!loaded}>
      {planned
        ? <WidgetStat value={done} unit={`of ${planned} sets${done >= planned ? " · done" : ""}`} pct={Math.min(100, Math.round((done / planned) * 100))} tone={done >= planned ? "bg-emerald-500" : "bg-orange-500"}
            caption={`${name} · ${Math.round(burned)} kcal burned · ${week}`} />
        : total
          ? <WidgetStat value={total} unit={total === 1 ? "set today" : "sets today"} pct={100} tone="bg-orange-500" caption={`${Math.round(burned)} kcal burned · ${week}`} />
          : <WidgetStat value={name || "No workout yet"} pct={0} tone="bg-orange-500" caption={days ? `${week} · tap to log today` : "Tap to log your first workout"} />}
    </HomeWidget>
  );
}
