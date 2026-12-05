import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { CalendarRange } from "lucide-react";
import HomeWidget, { WidgetStat } from "../components/HomeWidget";
import { auth } from "../utils/firebaseConfig";
import { loadProfile } from "../utils/profile";
import { currentPlan } from "../utils/currentPlan";
import { plannerToday, plannerDays } from "../utils/homeSummary";

/** Gym planner: today's workout from your plan, or the next one, and the training days this week. */
export default function PlannerWidget() {
  const [profile, setProfile] = useState(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => { loadProfile().then(setProfile).catch(() => {}).finally(() => setLoaded(true)); }), []);

  const plan = useMemo(() => (loaded ? currentPlan(profile, []).plan : null), [loaded, profile]);
  const shift = profile?.gym?.shift || null;
  const t = plannerToday(plan, shift);
  const days = plannerDays(plan, shift);

  return (
    <HomeWidget title="Gym planner" icon={CalendarRange} tone="teal" to="/planner" loading={!loaded}>
      {!t.perWeek
        ? <WidgetStat value="No plan yet" pct={0} tone="bg-teal-500" caption="Tap to build your weekly plan" />
        : <WidgetStat value={t.today || "Rest day"} pct={100} tone="bg-teal-500"
            caption={t.today ? `${t.perWeek} workouts a week · ${days.join(" ")}` : t.next ? `Next: ${t.next.name} on ${t.next.day} · ${t.perWeek} a week` : `${t.perWeek} workouts a week`} />}
    </HomeWidget>
  );
}
