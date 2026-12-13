import { Link } from "react-router-dom";
import { History, Plus } from "lucide-react";
import { historyPath } from "../routes";

/**
 * The row under a goal page's title: a big "Log" button to the page where the thing is added, and a quieter History button next to it,
 * so Home -> goal -> add -> Home is a loop. `add`: { to, label } (left out on the goals page, which only links to History); `history`: an area for historyPath ("nutrition", "body", "health").
 * One line always: the labels may shrink, and if a very narrow phone still cannot fit, the row scrolls sideways.
 */
export default function LogRow({ add, history }) {
  const base = "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold active:scale-95 min-[360px]:px-4";
  return (
    <nav aria-label="Log" data-testid="log-row" className="flex flex-nowrap items-center gap-1.5 overflow-x-auto min-[360px]:gap-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {add && <Link to={add.to} className={`${base} bg-blue-600 text-white shadow-sm`}><Plus size={16} strokeWidth={2.5} aria-hidden /> {add.label}</Link>}
      <Link to={historyPath(history)} className={`${base} bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300`}><History size={16} aria-hidden /> History</Link>
    </nav>
  );
}
