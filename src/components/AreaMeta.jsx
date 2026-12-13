import { useState } from "react";
import { Link } from "react-router-dom";
import { History, Target, Salad } from "lucide-react";
import StreakBadge from "./StreakBadge";
import AreaStreakSheet from "./AreaStreakSheet";
import { streakInfo, todayYmd, fmtStreakDate } from "../utils/streakInfo";

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

/**
 * The streak sheet of an area page (F-718). sheet: { dates (days that counted), what: [sentences], noun: "food", addLabel: "Add food", date (the page's day),
 * onAdd(), onToday() (switch the page to today first), reminder (true when the area has a reminder setting) }. Title and stats come from the data.
 */
function areaSheet(sheet, streak, goalTo, onClose) {
  const today = todayYmd();
  const i = streakInfo(sheet.dates, today);
  const goToday = (i.atRisk && sheet.date !== today) || sheet.date > today;
  const none = streak === 0;
  return (
    <AreaStreakSheet label={`${sheet.name} streak`} onClose={onClose}
      title={none ? "No streak yet" : `${plural(streak, "day")} in a row`}
      what={[none ? sheet.start : sheet.what, "Today not done yet keeps the streak alive. A whole day missed starts it again from zero."]}
      rows={[["Today", i.todayKept ? "kept" : "not yet"], ...(i.longest ? [["Longest streak", plural(i.longest, "day")]] : []), ["Last " + sheet.done, i.last ? fmtStreakDate(i.last) : "never"]]}
      link={{ to: goalTo, label: "Change goal in Goals" }}
      cta={{ label: sheet.addLabel, onClick: () => { if (goToday) sheet.onToday?.(); sheet.onAdd(); } }} />
  );
}


// Small pills on ONE line: they never wrap. If a very narrow phone cannot fit them, the row scrolls sideways (no scrollbar shown).
export const pill = "inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-blue-50 px-3 text-xs font-semibold text-blue-700 active:scale-95 dark:bg-blue-500/15 dark:text-blue-300";

/** The line under an area page's title: its streak, and links to its History and to where its goal is set. streak: null while loading. */
export default function AreaMeta({ streak, historyTo, goalTo, foodTo, streakNode, sheet, children }) {
  const [open, setOpen] = useState(false);
  return (<>
    <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-testid="area-meta">
      {streakNode || (streak !== null && <StreakBadge days={streak} compact onOpen={sheet ? () => setOpen(true) : undefined} />)}
      <Link to={historyTo} className={pill}><History size={14} aria-hidden /> History</Link>
      <Link to={goalTo} className={pill}><Target size={14} aria-hidden /> Goal</Link>
      {foodTo && <Link to={foodTo} className={pill}><Salad size={14} aria-hidden /> Food</Link>}
      {children}
    </div>
    {open && sheet && areaSheet(sheet, streak, goalTo, () => setOpen(false))}
  </>);
}
