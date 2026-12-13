// The training circles' data (F-735): for each of the last 7 days, the sets the plan had for that weekday and the sets actually logged.
import { currentPlan } from "./currentPlan.js";
import { scheduleFor, weekdayOf } from "./weekSchedule.js";
import { dayTotals } from "./workoutStats.js";

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** -> [{ date, today, planned (sets | null on a rest day), done (sets), any (something was logged) }], oldest first. */
export function trainingDayRows({ profile, exercises = [], today = new Date() }) {
  const { plan } = currentPlan(profile, exercises, today);
  const shift = profile?.gym?.shift || null;
  const todayKey = ymd(today);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i));
    const date = ymd(day);
    const mine = exercises.filter((e) => e.date === date);
    let planned = null;
    if (plan?.sessions?.length) {
      const idx = scheduleFor(plan.sessions.length, shift, day)[weekdayOf(day)];
      if (idx !== undefined) {
        const sessions = plan.sessions[idx]?.exercises || [];
        planned = sessions.reduce((t, e) => t + (Array.isArray(e.sets) ? e.sets.length : Number(e.sets) || e.setsDetail?.length || 0), 0) || null;
      }
    }
    return { date, today: date === todayKey, planned, done: dayTotals(mine).sets || 0, any: mine.length > 0 };
  });
}
