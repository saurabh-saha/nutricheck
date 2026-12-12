import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { getMeditationDays, saveMeditationDay, getMeditationGoal, saveMeditationGoal } from "../utils/meditation";
import { addLog, removeLog, streakOf, lastDays, goalMet, meditationGoalOf, isFutureDay } from "../utils/meditationMath";
import { getTodayDate } from "../utils/nutritionTracker";
import { track } from "../utils/track";

/** Meditation for a day (default today): { minutes, logs, goal, met, streak, week, add(minutes), setGoal(m), loaded }. */
export function useMeditation(date = getTodayDate()) {
  const [days, setDays] = useState({});
  const [goal, setGoalState] = useState(meditationGoalOf(null));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => onAuthStateChanged(auth, () => {
    const d = getMeditationDays().then(setDays).catch(() => {});
    const g = getMeditationGoal().then(setGoalState).catch(() => {});
    Promise.all([d, g]).then(() => setLoaded(true));
  }), []);

  const add = useCallback((minutes) => {
    if (!(minutes > 0) || date > getTodayDate()) return Promise.resolve();
    const next = addLog(days[date], minutes);
    setDays((d) => ({ ...d, [date]: next }));
    track("meditation_added", { minutes });
    return saveMeditationDay(date, next);
  }, [days, date]);

  // Any past day (or today): add a session to it, or take one away. Future days are refused.
  const addFor = useCallback((day, minutes) => {
    if (!(minutes > 0) || isFutureDay(day, date)) return Promise.resolve();
    const next = addLog(days[day], minutes);
    setDays((d) => ({ ...d, [day]: next }));
    track("meditation_added", { minutes, past_day: day !== date });
    return saveMeditationDay(day, next);
  }, [days, date]);
  const removeFor = useCallback((day, id) => {
    if (isFutureDay(day, date)) return Promise.resolve();
    const next = removeLog(days[day], id);
    setDays((d) => ({ ...d, [day]: next }));
    return saveMeditationDay(day, next);
  }, [days, date]);

  const setGoal = useCallback((m) => { const g = meditationGoalOf(m); setGoalState(g); return saveMeditationGoal(g); }, []);

  const day = days[date];
  return {
    minutes: day?.minutes || 0, logs: day?.logs || [], goal, loaded, add, addFor, removeFor, setGoal, days, today: date,
    met: goalMet(day, goal), streak: streakOf(days, goal, date), week: lastDays(days, goal, date, 7),
  };
}
