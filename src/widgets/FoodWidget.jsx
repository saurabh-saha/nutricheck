import { useMemo } from "react";
import { Utensils } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { useFoodLog } from "../hooks/useFoodLog";
import { useIntake } from "../context/ProfileContext";
import { computeSummary, getDefaultIntake, getTodayDate } from "../utils/nutritionTracker";
import { foodToday } from "../utils/homeSummary";
import { useGoalsSet } from "../hooks/useGoalsSet";
import { ROUTES } from "../routes";

/** Nutrition: calories left today against the goal. Logging by meal stays on the Nutrition page. */
export default function FoodWidget() {
  const { history, loaded } = useFoodLog();
  const { recommendedIntake, intakeLoaded } = useIntake();
  const goals = useGoalsSet();
  const intake = recommendedIntake || getDefaultIntake();
  const summary = useMemo(() => computeSummary(history.filter((e) => e.date === getTodayDate())), [history]);
  const f = foodToday(summary, intake);
  // No goals yet: show what was eaten, not "kcal left" against a made-up 2,000.
  if (goals.loaded && !goals.set) {
    return (
      <HomeTile title="Nutrition" icon={Utensils} tone="blue" to={ROUTES.nutrition} loading={!loaded || !intakeLoaded}
        value={f.eaten.toLocaleString()} unit="kcal eaten" pct={0}
        caption="No daily goal yet" />
    );
  }
  return (
    <HomeTile title="Nutrition" icon={Utensils} tone="blue" to={ROUTES.nutrition} loading={!loaded || !intakeLoaded}
      value={(f.over || f.left).toLocaleString()} unit={f.over ? "kcal over" : "kcal left"} pct={f.pct} bar={f.over ? "bg-rose-500" : "bg-blue-500"}
      caption={f.empty ? "Tap to log a meal" : `${f.eaten.toLocaleString()} of ${f.goal.toLocaleString()} kcal`} />
  );
}
