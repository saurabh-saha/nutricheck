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
import { makeSnapshot, backfillDates, dayKey } from "../utils/goalScoreLog";
import { saveSnapshots, BACKFILL_KEY } from "../utils/goalScoreStore";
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

  // The goals as they stood on `today` (a Date): the same maths for now and for the days a first run estimates (F-740).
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
      trainingDays: hasPlan ? trainingDayRows({ profile, exercises, today }) : null,
      healthRows: healthOn ? goalRows(health.reports, health.markers, healthGoals.saved) : [],
      targets: t ? { sugar: t.sugar.amount, saturatedFat: t.saturatedFat.amount, omega3: t.omega3.amount } : null,
      weightLog: Object.fromEntries(Object.entries(weightLog).filter(([d]) => d <= key)),
      supplements: sup.loaded && !sup.failed ? sup.list : [],
    });
  }, [profile, recommendedIntake, history, water, mind, weightLog, exercises, health.reports, health.markers, healthGoals.saved, healthOn, sup.list, sup.loaded, sup.failed]);

  // Before onboarding is finished the numbers are defaults, not the person's goals: no cards, the page asks for goals instead.
  const tracker = useMemo(() => (goalsSet.set ? buildAt(new Date()) : { goals: [], summary: summarize([]) }), [goalsSet.set, buildAt]);

  const loading = !(loaded && sup.loaded && foodLoaded && gymLoaded && intakeLoaded && health.loaded && goalsSet.loaded);

  // F-740: today's goal score is written to the history (debounced, the same day overwritten); the first run also estimates the previous 13 days.
  useEffect(() => {
    if (loading || !goalsSet.set || !tracker.goals.length) return undefined;
    const id = setTimeout(async () => {
      try {
        const now = new Date();
        const snaps = [makeSnapshot({ goals: tracker.goals, date: dayKey(now), now: now.getTime() })];
        let backfilled = false;
        try { backfilled = localStorage.getItem(BACKFILL_KEY) === "1"; } catch { /* private mode */ }
        if (!backfilled) {
          for (const date of backfillDates(now)) {
            const goals = buildAt(new Date(`${date}T12:00:00`)).goals;
            if (goals.length) snaps.push(makeSnapshot({ goals, date, now: now.getTime(), backfilled: true }));
          }
          try { safeSetItem(BACKFILL_KEY, "1"); } catch { /* private mode */ }
        }
        await saveSnapshots(snaps);
      } catch (err) { console.error("Couldn't record the goal score:", err); } // never blocks the page; the next load tries again
    }, 800);
    return () => clearTimeout(id);
  }, [loading, goalsSet.set, tracker, buildAt]);
  return { loading, tracker, profile, sup, unset: goalsSet.loaded && !goalsSet.set };
}
