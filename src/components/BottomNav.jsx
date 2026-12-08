import { NavLink } from "react-router-dom";
import { LayoutDashboard, Utensils, Droplet, Dumbbell, Flower2, HeartPulse } from "lucide-react";
import { ROUTES } from "../routes";
import { useSupplementDue } from "../hooks/useSupplementDue";

const TABS = [
  { to: ROUTES.home, label: "Home", icon: LayoutDashboard, end: true },
  { to: ROUTES.nutrition, label: "Nutrition", icon: Utensils },
  { to: ROUTES.body, label: "Body", icon: Dumbbell },
  { to: ROUTES.hydration, label: "Hydration", icon: Droplet },
  { to: ROUTES.mind, label: "Mind", icon: Flower2 },
  { to: ROUTES.health, label: "Health", icon: HeartPulse },
];

const base = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-[360px]:text-[11px] transition active:scale-95";
const idle = "text-gray-700 dark:text-white"; // white in dark mode, a readable dark grey in light mode
const active = "text-blue-600 dark:text-blue-400";

/** The tab bar on every screen size: Home and the five areas (nutrition, body, hydration, mind, health). On wide screens it stays as wide as the page column. */
export default function BottomNav() {
  const due = useSupplementDue(); // supplements due today and not ticked: a small dot on Nutrition
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-gray-700 dark:bg-gray-900/95">
      <div className="mx-auto flex max-w-2xl">
      {TABS.map(({ to, label, icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `${base} ${isActive ? active : idle}`}>
          {({ isActive }) => (<>
            <span className={`grid h-7 w-9 min-[360px]:w-11 place-items-center rounded-full transition ${isActive ? "bg-blue-100 dark:bg-blue-900/40" : ""}`}>
              <span className="relative">{(() => { const Icon = icon; return <Icon size={20} aria-hidden />; })()}
                {to === ROUTES.nutrition && due > 0 && <span data-testid="supplement-due-dot" className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-gray-900" aria-hidden />}</span>
            </span>
            {label}{to === ROUTES.nutrition && due > 0 && <span className="sr-only">, {due} supplement{due === 1 ? "" : "s"} due today</span>}
          </>)}
        </NavLink>
      ))}
      </div>
    </nav>
  );
}
