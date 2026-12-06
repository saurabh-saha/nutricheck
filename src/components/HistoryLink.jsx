import { Link } from "react-router-dom";
import { History as HistoryIcon } from "lucide-react";

/** The History icon beside a page's title, the same on Nutrition, Hydration, Body and Mind. */
export default function HistoryLink({ to }) {
  return (
    <Link to={to} aria-label="History" title="History" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-blue-600 active:bg-blue-50 dark:text-blue-400 dark:active:bg-blue-900/30">
      <HistoryIcon size={18} aria-hidden />
    </Link>
  );
}
