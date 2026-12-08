import { Link } from "react-router-dom";
import { Plus } from "lucide-react";

/**
 * The "Log" row under a goal page's title: one or two big buttons that go to the page where the thing is added, so Home -> goal -> add -> Home
 * is a loop. `links`: [{ to, label }]. The same look on every goal page (nutrition, body, health).
 */
export default function LogRow({ links }) {
  return (
    <nav aria-label="Log" className="flex flex-wrap gap-2" data-testid="log-row">
      {links.map(({ to, label }) => (
        <Link key={to} to={to} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm active:scale-95">
          <Plus size={16} strokeWidth={2.5} aria-hidden /> {label}
        </Link>
      ))}
    </nav>
  );
}
