import { getWeightLog, WEIGHT_EVENT } from "../utils/weightStore";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { useFoodLog } from "./useFoodLog";
import { useHealth } from "./useHealth";
import { useHealthGoals } from "./useHealthGoals";
import { useIntake } from "../context/ProfileContext";
import { useGoalsSet } from "./useGoalsSet";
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
import { trainingDayRows } from "../utils/trainingDays";
import { useSupplements } from "./useSupplements";
import { buildGoalTracker, summarize, cleanSeen, SEEN_KEY } from "../utils/goalTracker";
import { safeSetItem } from "../utils/safeStorage.js";

// What the person has seen or snoozed, on this device only (one small key; the logout wipe clears it with everything else).
export const readSeen = () => { try { return cleanSeen(JSON.parse(localStorage.getItem(SEEN_KEY) || "{}")); } catch { return {}; } };
export const writeSeen = (v) => { try { safeSetItem(SEEN_KEY, JSON.stringify(v)); } catch { /* private mode */ } };

/**
 * The goal tracker's data, shared by the Home carousel and the Goal tracker page: gathers what the other pages read (shared requests),
 * builds the goal cards (src/utils/goalTracker.js) and returns { loading, tracker, profile }. Lab-result goals only appear for a signed-in
 * person who has agreed to Health and has reports; a guest or a new person never triggers a health read.
 */
/** The Taken button on a due-today card: tick each dose it lists for today (the time of day is recorded). */
export const takeDoses = (sup, goal) => Promise.all((goal.action?.ids || []).map((id) => { const s = sup.list.find((x) => x.id === id); return s ? sup.tick(s, getTodayDate(), true) : null; }));

export function useGoalTracker() {
  const sup = useSupplements(true);

  const { history, loaded: foodLoaded } = useFoodLog();
  const { recommendedIntake, intakeLoaded } = useIntake();
  const { loaded: gymLoaded, profile, exercises } = useExerciseDay({ date: getTodayDate() });
  const goalsSet = useGoalsSet();
  const health = useHealth();
  const healthOn = health.consented && health.reports.length > 0;
  const healthGoals = useHealthGoals(healthOn);
  const [water, setWater] = useState({ days: {} });
  const [mind, setMind] = useState({ days: {}, goal: null });
  const [weightLog, setWeightLog] = useState({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => {
    Promise.allSettled([
      getWaterDays().then((days) => setWater({ days })),
      getMeditationDays().then((days) => setMind((m) => ({ ...m, days }))),
      getWeightLog().then(setWeightLog),
      getMeditationGoal().then((g) => setMind((m) => ({ ...m, goal: meditationGoalOf(g) }))),
    ]).then(() => setLoaded(true));
  }), []);

  useEffect(() => { // a check-in saved or removed on any screen: the weight card follows
    const refresh = () => getWeightLog().then(setWeightLog).catch(() => {});
    window.addEventListener(WEIGHT_EVENT, refresh);
    return () => window.removeEventListener(WEIGHT_EVENT, refresh);
  }, []);

  const tracker = useMemo(() => {
    // Before onboarding is finished the numbers are defaults, not the person's goals: no cards, the page asks for goals instead.
    if (!goalsSet.set) return { goals: [], summary: summarize([]) };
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
      trainingDays: hasPlan ? trainingDayRows({ profile, exercises, today }) : null,
      healthRows: healthOn ? goalRows(health.reports, health.markers, healthGoals.saved) : [],
      targets: t ? { sugar: t.sugar.amount, saturatedFat: t.saturatedFat.amount, omega3: t.omega3.amount } : null,
      weightLog,
      supplements: sup.loaded && !sup.failed ? sup.list : [],
    });
  }, [profile, recommendedIntake, history, water, mind, weightLog, exercises, health.reports, health.markers, healthGoals.saved, healthOn, goalsSet.set, sup.list, sup.loaded, sup.failed]);

  const loading = !(loaded && sup.loaded && foodLoaded && gymLoaded && intakeLoaded && health.loaded && goalsSet.loaded);
  return { loading, tracker, profile, sup, unset: goalsSet.loaded && !goalsSet.set };
}
