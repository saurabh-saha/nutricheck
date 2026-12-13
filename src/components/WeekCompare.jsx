import { ArrowUp, ArrowDown, Minus } from "lucide-react";
import { weekDelta } from "../utils/goalScoreLog";

const CHIP = {
  up: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  down: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  same: "bg-gray-100 text-gray-600 dark:bg-gray-700/60 dark:text-gray-300",
};

/** "Last week 5.2/10" and a change chip (up arrow +1.5 in the blue family, down arrow in amber, grey for no change); muted "Last week: no data yet" when there are too few days (F-758). */
export default function WeekCompare({ now, last, className = "" }) {
  if (!last) return null;
  if (!last.enough) return <p className={`text-xs text-gray-500 dark:text-gray-400 ${className}`} data-testid="week-compare">Last week: no data yet</p>;
  const d = weekDelta(now, last.out10);
  const Icon = d.dir === "up" ? ArrowUp : d.dir === "down" ? ArrowDown : Minus;
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600 dark:text-gray-300 ${className}`} data-testid="week-compare">
      <span>Last week <b className="font-semibold">{last.out10}/10</b>{last.estimated && <span className="text-gray-500"> (estimated)</span>}</span>
      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${CHIP[d.dir]}`} data-testid="week-delta"><Icon size={12} aria-hidden />{d.text}</span>
    </p>
  );
}
