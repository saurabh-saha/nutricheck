import { useState } from "react";
import { Link } from "react-router-dom";
import { Flower2, ChevronRight, Check, Flame } from "lucide-react";
import { MeditationCardSkeleton } from "./skeletons";
import MeditationDaySheet from "./MeditationDaySheet";
import { useMeditation } from "../hooks/useMeditation";
import { fmtMinutes, meditationPct } from "../utils/meditationMath";

const dayLetter = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" });

/** The last days as small dots: filled green when the goal was met. */
export function WeekDots({ week, onPick }) {
  return (
    <div className="flex gap-1" role="group" aria-label={`Last ${week.length} days: goal met on ${week.filter((d) => d.met).length}. Tap a day to see or add`}>
      {week.map((d, i) => (
        <button key={d.date} type="button" title={d.date} onClick={() => onPick?.(d.date)} aria-label={`${d.date}: ${d.minutes} min${d.met ? ", goal met" : ""}`}
          className={`grid h-6 w-6 active:scale-90 place-items-center rounded-full text-[11px] font-medium ${d.met ? "bg-emerald-500 text-white" : i === week.length - 1 ? "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200" : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"}`}>
          {d.met ? <Check size={13} strokeWidth={3} aria-hidden /> : dayLetter(d.date)}
        </button>
      ))}
    </div>
  );
}

/** Today's meditation on Home and Track: minutes against the goal, the last week, a one-tap "Done" and a way into the page. */
export default function MeditationCard() {
  const { minutes, goal, met, streak, week, add, addFor, removeFor, days, today, loaded } = useMeditation();
  const [pick, setPick] = useState(null);
  if (!loaded) return <MeditationCardSkeleton />;
  const pct = meditationPct(minutes, goal);

  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Meditation">
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white ${met ? "bg-emerald-500" : "bg-violet-500"}`}>
          <Flower2 size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold">Meditation</span>
            <span className="text-gray-500 dark:text-gray-400"><b className="text-gray-900 dark:text-white">{fmtMinutes(minutes)}</b> / {fmtMinutes(goal)}</span>
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Meditation goal">
            <div className={`h-full rounded-full transition-all ${met ? "bg-emerald-500" : "bg-violet-500"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <Link to="/meditate" aria-label="Open meditation" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-700 shadow-sm active:scale-95 dark:bg-gray-700 dark:text-gray-100">
          <ChevronRight size={20} aria-hidden />
        </Link>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <WeekDots week={week} onPick={setPick} />
        <button type="button" onClick={() => add(goal)} className="h-10 shrink-0 rounded-full bg-violet-600 px-3.5 text-sm font-semibold text-white active:scale-95">
          Done {goal} min
        </button>
      </div>
      <p className="mt-1 flex h-4 items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
        {streak > 0 ? <><Flame size={12} className="text-orange-500" aria-hidden /> {streak} {streak === 1 ? "day" : "days"} in a row</> : met ? "Done today" : "Not yet today"}
      </p>
      <MeditationDaySheet key={pick || "closed"} date={pick} today={today} days={days} goal={goal} defaultMinutes={goal} onAdd={addFor} onRemove={removeFor} onClose={() => setPick(null)} />
    </section>
  );
}
