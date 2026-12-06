import { Flame } from "lucide-react";

/** Days in a row, under every area page's title. Quiet grey with a prompt at zero, green with a flame once it is running. */
export default function StreakBadge({ days }) {
  return days > 0
    ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"><Flame size={12} aria-hidden /> {days}d streak</span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400"><Flame size={12} aria-hidden /> No streak yet</span>;
}
