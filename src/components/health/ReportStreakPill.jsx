import { Flame } from "lucide-react";
import { cycleStatus } from "../../utils/health/reportCycle";

const TONE = {
  none: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
  ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  soon: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  now: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  overdue: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200",
};

/** The Health streak: a flame and the number of 6-month periods with a report; a calm colour change as the next report gets close or late. */
export default function ReportStreakPill({ dates, today }) {
  const c = cycleStatus(dates, today);
  const word = c.state === "now" ? "Due now" : c.state === "overdue" ? "Overdue" : c.state === "soon" ? `${c.weeks}w` : "";
  const title = c.state === "none" ? "No report yet" : `${c.streak} period${c.streak === 1 ? "" : "s"} with a report. Next report ${c.label}.`;
  return (
    <span role="img" aria-label={title} title={title} className={`inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-semibold ${TONE[c.state]}`}>
      <Flame size={12} aria-hidden />{c.state === "none" ? "" : c.streak}{word && <span className="font-medium">· {word}</span>}
    </span>
  );
}
