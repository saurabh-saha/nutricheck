import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { GoalTrackerView, GoalTrackerSkeleton, SetGoalsCard } from "../components/GoalTrackerView";
import { auth } from "../utils/firebaseConfig";
import { useFoodLog } from "../hooks/useFoodLog";
import { useHealth } from "../hooks/useHealth";
import { useHealthGoals } from "../hooks/useHealthGoals";
import { useIntake } from "../context/ProfileContext";
import { useExerciseDay } from "../utils/useExerciseDay";
import { getWaterDays } from "../utils/water";
import { getMeditationDays, getMeditationGoal } from "../utils/meditation";
import { getTodayDate } from "../utils/nutritionTracker";
import { plannerAnswers } from "../utils/currentPlan";
import { workoutDaysInWeek } from "../utils/workoutStats";
import { waterGoalOf } from "../utils/waterMath";
import { meditationGoalOf } from "../utils/meditationMath";
import { extraTargets } from "../utils/nutrientExtras";
import { goalRows } from "../utils/health/healthGoals";
import { buildGoalTracker, planDeck, markSeen, snoozeGoal, cleanSeen, SEEN_KEY } from "../utils/goalTracker";
import { ROUTES } from "../routes";

// What the person has seen or snoozed, on this device only (one small key; the logout wipe clears it with everything else).
const readSeen = () => { try { return cleanSeen(JSON.parse(localStorage.getItem(SEEN_KEY) || "{}")); } catch { return {}; } };
const writeSeen = (v) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(v)); } catch { /* private mode */ } };

/**
 * Goal tracker: what the person set out to do and how it is going, one card per goal (see src/utils/goalTracker.js for the states).
 * Gathers the same data the other pages read (shared requests), so it adds no new storage. Lab-result goals only appear for a signed-in
 * person who has agreed to Health and has reports; a guest or a new person never triggers a health read.
 */
export default function GoalTrackerWidget() {
  const { history, loaded: foodLoaded } = useFoodLog();
  const { recommendedIntake, intakeLoaded } = useIntake();
  const { loaded: gymLoaded, profile, exercises } = useExerciseDay({ date: getTodayDate() });
  const health = useHealth();
  const healthOn = health.consented && health.reports.length > 0;
  const healthGoals = useHealthGoals(healthOn);
  const [water, setWater] = useState({ days: {} });
  const [mind, setMind] = useState({ days: {}, goal: null });
  const [loaded, setLoaded] = useState(false);
  const [seen, setSeen] = useState(() => readSeen());
  const [deck, setDeck] = useState(null); // the order is decided once per visit, so cards do not jump while you read them
  const [gone, setGone] = useState(() => new Set());
  useEffect(() => onAuthStateChanged(auth, () => {
    Promise.allSettled([
      getWaterDays().then((days) => setWater({ days })),
      getMeditationDays().then((days) => setMind((m) => ({ ...m, days }))),
      getMeditationGoal().then((g) => setMind((m) => ({ ...m, goal: meditationGoalOf(g) }))),
    ]).then(() => setLoaded(true));
  }), []);

  const tracker = useMemo(() => {
    const today = new Date();
    const hasPlan = Number.isInteger(profile?.workoutsPerWeek) || Boolean(profile?.gym?.plan?.sessions?.length);
    const calories = Number(recommendedIntake?.calories) || 0;
    const t = calories ? extraTargets({ calories, sex: profile?.sex || null, markers: health.markers }) : null;
    return buildGoalTracker({
      today, profile, intake: recommendedIntake, history,
      water: { days: water.days, goal: waterGoalOf(profile) },
      mind: { days: mind.days, goal: mind.goal ?? meditationGoalOf(null) },
      perWeek: hasPlan ? plannerAnswers(profile).perWeek : 0,
      sessionDays: workoutDaysInWeek(exercises, today),
      healthRows: healthOn ? goalRows(health.reports, health.markers, healthGoals.saved) : [],
      targets: t ? { sugar: t.sugar.amount, saturatedFat: t.saturatedFat.amount, omega3: t.omega3.amount } : null,
    });
  }, [profile, recommendedIntake, history, water, mind, exercises, health.reports, health.markers, healthGoals.saved, healthOn]);

  const loading = !(loaded && foodLoaded && gymLoaded && intakeLoaded && health.loaded);
  if (!loading && deck === null) setDeck(planDeck(tracker.goals, seen, Date.now()));
  if (loading || deck === null) return <GoalTrackerSkeleton />;
  if (!tracker.goals.length) return <SetGoalsCard to={profile?.weight ? ROUTES.nutritionGoals : ROUTES.profile} />;

  const byId = new Map(tracker.goals.map((g) => [g.id, g]));
  const goals = deck.ids.filter((id) => !gone.has(id) && byId.has(id)).map((id) => byId.get(id));
  const save = (next) => { setSeen(next); writeSeen(next); };
  return (
    <GoalTrackerView goals={goals} summary={tracker.summary} newIds={new Set(deck.newIds)} next={deck.next}
      onSeen={(g) => save(markSeen(seen, g, Date.now()))}
      onSnooze={(g) => { save(snoozeGoal(seen, g, Date.now())); setGone((s) => new Set(s).add(g.id)); }} />
  );
}
