import { useMemo } from "react";
import { Utensils } from "lucide-react";
import HomeWidget, { WidgetStat } from "../components/HomeWidget";
import { useFoodLog } from "../hooks/useFoodLog";
import { useIntake } from "../context/ProfileContext";
import { computeSummary, getDefaultIntake, getTodayDate } from "../utils/nutritionTracker";
import { foodToday } from "../utils/homeSummary";

/** Track: calories left today against the goal, and protein. Logging by meal stays on the Track page. */
export default function FoodWidget() {
  const { history, loaded } = useFoodLog();
  const { recommendedIntake, intakeLoaded } = useIntake();
  const intake = recommendedIntake || getDefaultIntake();
  const summary = useMemo(() => computeSummary(history.filter((e) => e.date === getTodayDate())), [history]);
  const f = foodToday(summary, intake);
  const protein = Math.round(summary.protein || 0);

  return (
    <HomeWidget title="Food today" icon={Utensils} tone="blue" to="/track" loading={!loaded || !intakeLoaded}>
      {f.empty
        ? <WidgetStat value="Nothing yet" pct={0} caption={`Tap to log your first meal · goal ${f.goal.toLocaleString()} kcal`} />
        : <WidgetStat value={(f.over ? f.over : f.left).toLocaleString()} unit={f.over ? "kcal over" : "kcal left"} pct={f.pct}
            tone={f.over ? "bg-rose-500" : "bg-blue-500"} caption={`${f.eaten.toLocaleString()} / ${f.goal.toLocaleString()} kcal · ${protein} g protein`} />}
    </HomeWidget>
  );
}
