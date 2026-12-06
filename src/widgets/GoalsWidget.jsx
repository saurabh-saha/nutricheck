import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Utensils, Droplet, Dumbbell } from "lucide-react";
import { RowsCard } from "../components/HomeWidget";
import { auth } from "../utils/firebaseConfig";
import { useIntake } from "../context/ProfileContext";
import { loadProfile } from "../utils/profile";
import { getMeditationGoal } from "../utils/meditation";
import { plannerAnswers } from "../utils/currentPlan";
import { waterGoalOf, fmtWater } from "../utils/waterMath";
import { fmtMinutes } from "../utils/meditationMath";
import MeditationIcon from "../components/MeditationIcon";

/** Set your goals: one row per area (nutrition, hydration, body, mind) with today's goal; tap one to change it. */
export default function GoalsWidget() {
  const { recommendedIntake: t, intakeLoaded } = useIntake();
  const [profile, setProfile] = useState(null);
  const [mind, setMind] = useState(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => {
    Promise.allSettled([loadProfile().then(setProfile), getMeditationGoal().then(setMind)]).then(() => setLoaded(true));
  }), []);

  const perWeek = plannerAnswers(profile).perWeek;
  const rows = [
    { id: "nutrition", title: "Nutrition", icon: Utensils, tone: "blue", to: "/profile/nutrition#targets",
      text: t ? `${Math.round(t.calories).toLocaleString()} kcal · ${Math.round(t.protein)} g protein a day` : "Not set yet · tap to set your daily targets" },
    { id: "body", title: "Body", icon: Dumbbell, tone: "orange", to: "/planner",
      text: perWeek ? `Workout plan · ${perWeek} workouts a week` : "No workout plan yet · tap to build one" },
    { id: "hydration", title: "Hydration", icon: Droplet, tone: "sky", to: "/profile/nutrition#water", text: `${fmtWater(waterGoalOf(profile))} a day` },
    { id: "mind", title: "Mind", icon: MeditationIcon, tone: "violet", to: "/profile/nutrition#mind", text: mind ? `${fmtMinutes(mind)} of meditation a day` : "10 min a day (tap to change)" },
  ];
  return <RowsCard label="Your goals" rows={rows} loading={!loaded || !intakeLoaded} />;
}
