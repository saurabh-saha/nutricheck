import { Flame } from "lucide-react";

/**
 * Days in a row, under every area page's title. Green with a flame and the number once it is running; at zero just a quiet grey flame
 * (no words) so the row of pills stays on one line. `compact` keeps it that small.
 */
export default function StreakBadge({ days, compact = false }) {
  if (days > 0) {
    return <span className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"><Flame size={12} aria-hidden /> {days}{compact ? "d" : "d streak"}</span>;
  }
  return compact
    ? <span role="img" aria-label="No streak yet" title="No streak yet" className="inline-flex min-h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"><Flame size={14} aria-hidden /></span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400"><Flame size={12} aria-hidden /> No streak yet</span>;
}
