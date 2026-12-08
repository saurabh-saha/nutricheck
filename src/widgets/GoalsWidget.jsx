import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Utensils, Droplet, Dumbbell, Flower2 } from "lucide-react";
import { MiniTile } from "../components/HomeWidget";
import { auth } from "../utils/firebaseConfig";
import { useIntake } from "../context/ProfileContext";
import { loadProfile } from "../utils/profile";
import { getMeditationGoal } from "../utils/meditation";
import { plannerAnswers } from "../utils/currentPlan";
import { waterGoalOf, fmtWater } from "../utils/waterMath";
import { fmtMinutes } from "../utils/meditationMath";
import { useGoalsSet } from "../hooks/useGoalsSet";
import { ROUTES } from "../routes";

/** Set your goals: one row per area (nutrition, hydration, body, mind) with today's goal; tap one to change it. */
export default function GoalsWidget() {
  const { recommendedIntake: t, intakeLoaded } = useIntake();
  const goals = useGoalsSet();
  const unset = goals.loaded && !goals.set;
  const [profile, setProfile] = useState(null);
  const [mind, setMind] = useState(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => {
    Promise.allSettled([loadProfile().then(setProfile), getMeditationGoal().then(setMind)]).then(() => setLoaded(true));
  }), []);

  const perWeek = plannerAnswers(profile).perWeek;
  const rows = [
    { id: "nutrition", title: "Nutrition", icon: Utensils, tone: "blue", to: `${ROUTES.nutritionGoals}#targets`, value: t ? `${Math.round(t.calories).toLocaleString()}` : "Set",
      hint: t ? `${Math.round(t.calories).toLocaleString()} kcal and ${Math.round(t.protein)} g protein a day` : "not set yet, tap to set your daily targets" },
    { id: "body", title: "Body", icon: Dumbbell, tone: "orange", to: ROUTES.bodyGoals, value: perWeek ? `${perWeek}/wk` : "Plan",
      hint: perWeek ? `workout plan, ${perWeek} workouts a week` : "no workout plan yet, tap to build one" },
    { id: "hydration", title: "Hydration", icon: Droplet, tone: "sky", to: `${ROUTES.nutritionGoals}#water`, value: unset ? "Set" : fmtWater(waterGoalOf(profile)), hint: unset ? `default ${fmtWater(waterGoalOf(profile))} of water a day, tap to set yours` : `${fmtWater(waterGoalOf(profile))} of water a day` },
    { id: "mind", title: "Mind", icon: Flower2, tone: "violet", to: `${ROUTES.nutritionGoals}#mind`, value: unset ? "Set" : fmtMinutes(mind || 10), hint: unset ? `default ${fmtMinutes(mind || 10)} of meditation a day, tap to set yours` : `${fmtMinutes(mind || 10)} of meditation a day` },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {rows.map(({ id, ...r }) => <MiniTile key={id} {...r} loading={!loaded || !intakeLoaded} />)}
    </div>
  );
}
