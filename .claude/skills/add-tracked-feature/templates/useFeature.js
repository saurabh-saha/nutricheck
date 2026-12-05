import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { loadProfile } from "../utils/profile";
import { getDays, saveDay } from "../utils/feature";
import { addLog, goalOf } from "../utils/featureMath";
import { track } from "../utils/track";

/** One day's <feature> and goal: { total, goal, add(amount), loaded }. Adding logs the entry with its time, updating the screen at once. */
export function useFeature(date) {
  const [days, setDays] = useState({});
  const [goal, setGoal] = useState(goalOf(null));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => onAuthStateChanged(auth, () => {
    const mine = getDays().then(setDays).catch(() => {});
    const prof = loadProfile().then((p) => setGoal(goalOf(p))).catch(() => {});
    Promise.all([mine, prof]).then(() => setLoaded(true));
  }), []);

  const total = days[date]?.total || 0;
  const add = useCallback((amount) => {
    if (!(amount > 0)) return Promise.resolve();
    const next = addLog(days[date], amount);
    setDays((d) => ({ ...d, [date]: next }));
    track("feature_added", { amount }); // rename: <feature>_added
    return saveDay(date, next);
  }, [days, date]);

  return { total, goal, add, loaded };
}
