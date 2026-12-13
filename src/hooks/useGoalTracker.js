import { getWeightLog, WEIGHT_EVENT } from "../utils/weightStore";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import { makeSnapshot, dayKey } from "../utils/goalScoreLog";
import { saveSnapshots } from "../utils/goalScoreStore";
import { useSupplements } from "./useSupplements";
import { buildGoalTracker, summarize } from "../utils/goalTracker";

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

  // The goals as they stood on `today` (a Date): the same maths as the live goals.
  const buildAt = useCallback((today) => {
    const hasPlan = Number.isInteger(profile?.workoutsPerWeek) || Boolean(profile?.gym?.plan?.sessions?.length);
    const calories = Number(recommendedIntake?.calories) || 0;
    const t = calories ? extraTargets({ calories, sex: profile?.sex || null, markers: health.markers }) : null;
    const key = dayKey(today);
    return buildGoalTracker({
      today, profile, intake: recommendedIntake, history,
      water: { days: water.days, goal: waterGoalOf(profile) },
      mind: { days: mind.days, goal: mind.goal ?? meditationGoalOf(null) },
      perWeek: hasPlan ? plannerAnswers(profile).perWeek : 0,
      sessionDays: workoutDaysInWeek(exercises, today),
      trainingStats: (() => { // F-761: sessions in the rolling last 7 days, whether any was ever logged, and how old the plan is
        const todayKey = dayKey(today), from = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
        const dates = new Set(exercises.filter((e) => e.date && e.date <= todayKey).map((e) => e.date));
        const start = profile?.gym?.start;
        const age = start && /^\d{4}-\d{2}-\d{2}$/.test(start) ? Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1, Number(start.slice(8, 10)))) / 864e5) : null;
        return { last7: [...dates].filter((d) => d >= from).length, ever: dates.size > 0, planAgeDays: age };
      })(),
      trainingDays: hasPlan ? trainingDayRows({ profile, exercises, today }) : null,
      healthRows: healthOn ? goalRows(health.reports, health.markers, healthGoals.saved) : [],
      targets: t ? { sugar: t.sugar.amount, saturatedFat: t.saturatedFat.amount, omega3: t.omega3.amount } : null,
      weightLog: Object.fromEntries(Object.entries(weightLog).filter(([d]) => d <= key)),
      supplements: sup.loaded && !sup.failed ? sup.list : [],
      core: true, // F-751: everyone who finished goal setup gets the nine core goals
    });
  }, [profile, recommendedIntake, history, water, mind, weightLog, exercises, health.reports, health.markers, healthGoals.saved, healthOn, sup.list, sup.loaded, sup.failed]);

  // Before onboarding is finished the numbers are defaults, not the person's goals: no cards, the page asks for goals instead.
  const tracker = useMemo(() => (goalsSet.set ? buildAt(new Date()) : { goals: [], summary: summarize([]) }), [goalsSet.set, buildAt]);

  const loading = !(loaded && sup.loaded && foodLoaded && gymLoaded && intakeLoaded && health.loaded && goalsSet.loaded);

  // F-740: today's goal score is written to the history (debounced, the same day overwritten). Only days the app really recorded are kept: no estimates of past days (F-759b).
  useEffect(() => {
    if (loading || !goalsSet.set || !tracker.goals.some((g) => g.state !== "notStarted")) return undefined; // nothing started: no score to keep
    const id = setTimeout(async () => {
      try {
        const now = new Date();
        const snaps = [makeSnapshot({ goals: tracker.goals, date: dayKey(now), now: now.getTime() })];
        await saveSnapshots(snaps);
      } catch (err) { console.error("Couldn't record the goal score:", err); } // never blocks the page; the next load tries again
    }, 800);
    return () => clearTimeout(id);
  }, [loading, goalsSet.set, tracker, buildAt]);
  return { loading, tracker, profile, sup, unset: goalsSet.loaded && !goalsSet.set };
}
