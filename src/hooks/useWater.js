import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { loadProfile } from "../utils/profile";
import { getWaterDays, setWater } from "../utils/water";
import { addWater, waterGoalOf } from "../utils/waterMath";
import { track } from "../utils/track";

/** One day's water and the goal: { ml, goal, add(amount) }. Adding updates the screen at once, then saves. */
export function useWater(date) {
  const [days, setDays] = useState({});
  const [goal, setGoal] = useState(waterGoalOf(null));

  useEffect(() => onAuthStateChanged(auth, () => {
    getWaterDays().then(setDays).catch(() => {});
    loadProfile().then((p) => setGoal(waterGoalOf(p))).catch(() => {});
  }), []);

  const ml = days[date] || 0;
  const add = useCallback((amount) => {
    const next = addWater(days[date] || 0, amount);
    setDays((d) => ({ ...d, [date]: next }));
    if (amount > 0) track("water_added", { ml: amount });
    return setWater(date, next);
  }, [days, date]);

  return { ml, goal, add };
}
