import { areaLook } from "../utils/goalLook";
import { STATE_LABEL } from "../utils/goalTracker";

const CHIP = {
  onTrack: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  done: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  almost: "bg-yellow-50 text-yellow-800 ring-1 ring-inset ring-yellow-300 dark:bg-yellow-500/10 dark:text-yellow-200 dark:ring-yellow-500/40",
  slipping: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  notStarted: "bg-gray-100 text-gray-600 dark:bg-gray-700/60 dark:text-gray-300",
  waiting: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
};

/** One goal with its state chip and points: the same small row in the "why this score" sheet and under a day in History > Goals (F-760), so they cannot drift. */
export default function GoalScoreRow({ area, label, state, points, reason = "", action = "", count = "", full = "" }) {
  const look = areaLook(area), Icon = look.icon;
  return (
    <li data-state={state} className="rounded-2xl bg-gray-50 p-2.5 dark:bg-gray-800/70" data-testid="score-row" title={full || undefined} aria-label={full ? `${label}, ${STATE_LABEL[state] || state}, ${points} ${points === 1 ? "point" : "points"}. ${full}` : undefined}>
      <div className="flex items-center gap-2">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${look.tint}`} aria-hidden><Icon size={15} className={look.tone} /></span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${CHIP[state] || CHIP.notStarted}`}>{STATE_LABEL[state] || state}</span>
        <span className="w-9 shrink-0 text-right text-sm font-bold tabular-nums" aria-label={`${points} ${points === 1 ? "point" : "points"}`}>{points}</span>
      </div>
      {action && (
        <p className="mt-1 flex items-center justify-between gap-2 pl-9 text-xs text-gray-600 dark:text-gray-300" data-testid="score-evidence" aria-hidden={full ? true : undefined}>
          <span className="min-w-0 truncate">{action}</span>
          {count && <span className="shrink-0 font-semibold tabular-nums" data-testid="score-count">{count}</span>}
        </p>
      )}
      {!action && reason && <p className="mt-1 pl-9 text-xs text-gray-600 dark:text-gray-300" data-testid="score-evidence">{reason}</p>}
    </li>
  );
}
