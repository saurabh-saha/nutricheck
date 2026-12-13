import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { validHistoryDay } from "../routes";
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

const addDays = (ymd, n) => { const d = new Date(`${ymd}T00:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/**
 * The day a page shows: today until the person picks another. A picked day lives in the page URL (?day=YYYY-MM-DD, replace not push), so it
 * survives Back, History/Goal/Food and back, and a reload; today is never written (plain URLs stay clean), and it moves on with the
 * calendar. An invalid or future ?day= is ignored (today). A link without ?day= (the bottom nav) opens on today.
 */
export function useSelectedDay({ ahead = 0 } = {}) {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const last = ahead > 0 ? addDays(today, ahead) : today; // Body lets the chip go days ahead, to plan
  const date = validHistoryDay(params.get("day"), last) || today;
  const setDate = useCallback((d) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (d && d !== getTodayDate()) n.set("day", d); else n.delete("day");
    return n;
  }, { replace: true }), [setParams]);
  return [date, setDate];
}
