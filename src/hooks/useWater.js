import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { loadProfile } from "../utils/profile";
import { getWaterDays, saveWaterDay } from "../utils/water";
import { addLog, waterGoalOf } from "../utils/waterMath";
import { track } from "../utils/track";
import { getTodayDate } from "../utils/nutritionTracker";

/** One day's water and the goal: { ml, goal, add(ml), loaded }. Adding logs the drink with the time, updating the screen at once. */
export function useWater(date) {
  const [days, setDays] = useState({});
  const [goal, setGoal] = useState(waterGoalOf(null));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => onAuthStateChanged(auth, () => {
    const water = getWaterDays().then(setDays).catch(() => {});
    const mine = loadProfile().then((p) => setGoal(waterGoalOf(p))).catch(() => {});
    Promise.all([water, mine]).then(() => setLoaded(true));
  }), []);

  const ml = days[date]?.ml || 0;
  const add = useCallback((amount) => {
    if (!(amount > 0) || date > getTodayDate()) return Promise.resolve(); // no water for a day that hasn't happened
    const next = addLog(days[date], amount);
    setDays((d) => ({ ...d, [date]: next }));
    track("water_added", { ml: amount });
    return saveWaterDay(date, next);
  }, [days, date]);

  return { ml, goal, add, loaded, days };
}
