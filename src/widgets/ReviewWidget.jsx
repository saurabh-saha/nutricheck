import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Utensils, Droplet, Dumbbell, Flower2 } from "lucide-react";
import { MiniTile } from "../components/HomeWidget";
import { auth } from "../utils/firebaseConfig";
import { useFoodLog } from "../hooks/useFoodLog";
import { useIntake } from "../context/ProfileContext";
import { useExerciseDay } from "../utils/useExerciseDay";
import { getWaterDays } from "../utils/water";
import { getMeditationDays, getMeditationGoal } from "../utils/meditation";
import { loadProfile } from "../utils/profile";
import { currentPlan } from "../utils/currentPlan";
import { getDefaultIntake, getTodayDate } from "../utils/nutritionTracker";
import { waterGoalOf } from "../utils/waterMath";
import { meditationGoalOf } from "../utils/meditationMath";
import { partWeek, entryStats } from "../utils/workoutStats";
import { PARTS } from "../utils/gymPlan";
import { nutritionReview, hydrationReview, bodyReview, mindReview, sparkFor } from "../utils/homeSummary";
import { historyPath } from "../routes";

/** The week so far, one line per area: what looked good and what lacked. Tap a row for that area's History. */
export default function ReviewWidget() {
  const { history, loaded: foodLoaded } = useFoodLog();
  const { recommendedIntake, intakeLoaded } = useIntake();
  const { loaded: gymLoaded, profile, exercises } = useExerciseDay({ date: getTodayDate() });
  const [water, setWater] = useState({ days: {}, goal: 2000 });
  const [mind, setMind] = useState({ days: {}, goal: 10 });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => {
    Promise.allSettled([
      getWaterDays().then((days) => setWater((w) => ({ ...w, days }))),
      loadProfile().then((p) => setWater((w) => ({ ...w, goal: waterGoalOf(p) }))),
      getMeditationDays().then((days) => setMind((m) => ({ ...m, days }))),
      getMeditationGoal().then((g) => setMind((m) => ({ ...m, goal: meditationGoalOf(g) }))),
    ]).then(() => setLoaded(true));
  }), []);

  const rows = useMemo(() => {
    const today = new Date();
    const intake = recommendedIntake || getDefaultIntake();
    const plan = currentPlan(profile, exercises).plan;
    const mk = (id, title, icon, tone, to, r, spark) => ({ id, title, icon, tone, to, value: spark.stat, spark: { values: spark.values, goal: spark.goal }, verdict: r.verdict, hint: `${spark.stat} ${spark.label}. ${r.text}` });
    const sets = {};
    exercises.forEach((e) => { if (e.kind === "reps") sets[e.date] = { sets: (sets[e.date]?.sets || 0) + entryStats(e).sets }; });
    const week = partWeek(exercises, PARTS, today);
    return [
      mk("nutrition", "Nutrition", Utensils, "blue", historyPath("nutrition"), nutritionReview(history, intake.calories, today), sparkFor("nutrition", { today, history, field: "kcal", goal: intake.calories })),
      mk("body", "Body", Dumbbell, "orange", historyPath("body"), bodyReview(plan, week, today), sparkFor("body", { today, days: sets, plan, week })),
      mk("hydration", "Hydration", Droplet, "sky", historyPath("hydration"), hydrationReview(water.days, water.goal, today), sparkFor("hydration", { today, days: water.days, field: "ml", goal: water.goal })),
      mk("mind", "Mind", Flower2, "violet", historyPath("mind"), mindReview(mind.days, mind.goal, today), sparkFor("mind", { today, days: mind.days, field: "minutes", goal: mind.goal })),
    ];
  }, [history, recommendedIntake, profile, exercises, water, mind]);

  const loading = !(loaded && foodLoaded && gymLoaded && intakeLoaded);
  return (
    <div className="grid grid-cols-4 gap-2">
      {rows.map(({ id, ...r }) => <MiniTile key={id} {...r} loading={loading} />)}
    </div>
  );
}
