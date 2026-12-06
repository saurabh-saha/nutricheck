import { Link } from "react-router-dom";
import { History as HistoryIcon } from "lucide-react";
import DateChip from "./DateChip";

/** The right side of every area page's title row: a History link and the day picker, the same on Nutrition, Hydration, Body and Mind. */
export default function PageTools({ historyTo, date, onDate, ahead = 0 }) {
  return (
    <div className="flex shrink-0 items-center gap-3">
      <Link to={historyTo} aria-label="History" className="grid h-9 w-9 place-items-center rounded-full text-blue-600 active:bg-blue-50 dark:text-blue-400 dark:active:bg-blue-900/30">
        <HistoryIcon size={18} aria-hidden />
      </Link>
      <DateChip value={date} onChange={onDate} ahead={ahead} />
    </div>
  );
}
