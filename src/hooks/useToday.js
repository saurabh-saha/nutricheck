import { useCallback, useEffect, useRef, useState } from "react";
import { getTodayDate } from "../utils/nutritionTracker";

/** Today's date (YYYY-MM-DD), kept current: it moves on at midnight and when the tab or app comes back to the front. */
export function useToday() {
  const [today, setToday] = useState(getTodayDate);
  useEffect(() => {
    const update = () => setToday(getTodayDate());
    let timer;
    const arm = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      timer = setTimeout(() => { update(); arm(); }, Math.min(next - now, 2 ** 31 - 1));
    };
    const onShow = () => { if (document.visibilityState !== "hidden") update(); };
    arm();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", update);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", onShow); window.removeEventListener("focus", update); };
  }, []);
  return today;
}

/**
 * The day a page shows: today until the person picks another. While it is on today it moves on with the calendar,
 * so a page left open past midnight shows the new day (and adds to it), not "Yesterday".
 */
export function useSelectedDay() {
  const today = useToday();
  const [date, setDateState] = useState(today);
  const followToday = useRef(true);
  const todayRef = useRef(today);
  todayRef.current = today;
  const setDate = useCallback((d) => { followToday.current = d === todayRef.current; setDateState(d); }, []);
  useEffect(() => { if (followToday.current) setDateState(today); }, [today]);
  return [date, setDate];
}
