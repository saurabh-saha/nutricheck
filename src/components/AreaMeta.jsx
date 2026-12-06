import { Link } from "react-router-dom";
import { History, Target } from "lucide-react";
import StreakBadge from "./StreakBadge";

const pill = "inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 active:scale-95 dark:bg-blue-500/15 dark:text-blue-300";

/** The line under an area page's title: its streak, and links to its History and to where its goal is set. streak: null while loading. */
export default function AreaMeta({ streak, historyTo, goalTo }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {streak !== null && <StreakBadge days={streak} />}
      <Link to={historyTo} className={pill}><History size={12} aria-hidden /> History</Link>
      <Link to={goalTo} className={pill}><Target size={12} aria-hidden /> Goal</Link>
    </div>
  );
}
