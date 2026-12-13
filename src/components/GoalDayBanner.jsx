import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { ROUTES } from "../routes";
import { dayExtra, extraTargets } from "../utils/nutrientExtras";
import { dayLabel } from "../utils/goalTracker";

const KEYS = ["calories", "sugar", "saturatedFat", "omega3"];
const isGoalKey = (k) => KEYS.includes(k);
const g1 = (n) => `${Math.round(n * 10) / 10} g`;

/**
 * F-720: shown at the top of a day opened from a goal's week dot. The goal and what this day came to, in one line, with a way back to Goals.
 * entries: that day's foods. A nutrient with no estimates on the day says so instead of a number.
 */
export default function GoalDayBanner({ goalKey, date, entries, calories, sex, markers, onDismiss }) {
  if (!isGoalKey(goalKey) || !(calories > 0)) return null;
  const limit = goalKey !== "omega3";
  let target, value, unit, name, partial = false, none = false;
  if (goalKey === "calories") {
    target = Math.round(calories); value = Math.round(entries.reduce((t, e) => t + (Number(e.nutrition?.calories) || 0), 0));
    unit = (n) => `${Math.round(n).toLocaleString()} kcal`; name = "Calories";
  } else {
    const t = extraTargets({ calories, sex, markers })[goalKey]?.amount;
    const ex = dayExtra(entries, goalKey);
    target = t; value = ex.value; partial = ex.state === "partial"; none = ex.state === "none";
    unit = g1; name = { sugar: "Sugar", saturatedFat: "Saturated fat", omega3: "Omega-3" }[goalKey];
  }
  if (!(target > 0)) return null;
  const diff = value - target;
  const verdict = none ? "" : limit ? (diff > 0 ? ` (over by ${unit(diff)})` : " (within the limit)") : (diff >= 0 ? " (goal met)" : ` (${unit(-diff)} short)`);
  const thisDay = none ? "no estimates for this day's foods" : `${unit(value)}${partial ? " so far (some foods have no estimate)" : ""}${verdict}`;
  return (
    <section aria-label={`${name} goal for ${dayLabel(date)}`} data-testid="goal-day-banner" className="flex items-start gap-2 rounded-2xl bg-blue-50 p-3 text-sm dark:bg-blue-500/10">
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Goal: {limit ? "under" : ""} {unit(target)}.</span> This day: {thisDay}.{" "}
        <Link to={ROUTES.goals} className="font-semibold text-blue-700 underline dark:text-blue-300">Back to Goals</Link>
      </p>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-m-2 grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full text-gray-500 active:scale-95"><X size={16} aria-hidden /></button>
    </section>
  );
}
