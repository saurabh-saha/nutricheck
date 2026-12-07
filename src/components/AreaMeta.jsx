import { Link } from "react-router-dom";
import { History, Target, HeartPulse } from "lucide-react";
import StreakBadge from "./StreakBadge";

const pill = "inline-flex min-h-9 items-center gap-1 rounded-full bg-blue-50 px-3.5 text-xs font-semibold text-blue-700 active:scale-95 dark:bg-blue-500/15 dark:text-blue-300";

/** The line under an area page's title: its streak, and links to its History and to where its goal is set. streak: null while loading. */
export default function AreaMeta({ streak, historyTo, goalTo, healthTo }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {streak !== null && <StreakBadge days={streak} />}
      <Link to={historyTo} className={pill}><History size={14} aria-hidden /> History</Link>
      <Link to={goalTo} className={pill}><Target size={14} aria-hidden /> Goal</Link>
      {healthTo && <Link to={healthTo} className={pill}><HeartPulse size={14} aria-hidden /> Health</Link>}
    </div>
  );
}
