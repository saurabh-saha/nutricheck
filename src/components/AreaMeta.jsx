import { Link } from "react-router-dom";
import { History, Target, Salad } from "lucide-react";
import StreakBadge from "./StreakBadge";

// Small pills on ONE line: they never wrap. If a very narrow phone cannot fit them, the row scrolls sideways (no scrollbar shown).
export const pill = "inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-blue-50 px-3 text-xs font-semibold text-blue-700 active:scale-95 dark:bg-blue-500/15 dark:text-blue-300";

/** The line under an area page's title: its streak, and links to its History and to where its goal is set. streak: null while loading. */
export default function AreaMeta({ streak, historyTo, goalTo, foodTo, streakNode, children }) {
  return (
    <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-testid="area-meta">
      {streakNode || (streak !== null && <StreakBadge days={streak} compact />)}
      <Link to={historyTo} className={pill}><History size={14} aria-hidden /> History</Link>
      <Link to={goalTo} className={pill}><Target size={14} aria-hidden /> Goal</Link>
      {foodTo && <Link to={foodTo} className={pill}><Salad size={14} aria-hidden /> Food</Link>}
      {children}
    </div>
  );
}
