import { NavLink } from "react-router-dom";
import { LayoutDashboard, Utensils, Droplet, Dumbbell, Flower2, Menu } from "lucide-react";

const TABS = [
  { to: "/", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/track", label: "Nutrition", icon: Utensils },
  { to: "/water", label: "Hydration", icon: Droplet },
  { to: "/workout", label: "Body", icon: Dumbbell },
  { to: "/meditate", label: "Mind", icon: Flower2 },
];

const base = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition active:scale-95";
const idle = "text-gray-500 dark:text-gray-400";
const active = "text-blue-600 dark:text-blue-400";

/** Phone-only tab bar: Home and the four areas (nutrition, hydration, body, mind), and "More" opens the full menu (planner, targets, history…). */
export default function BottomNav({ onMore }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-gray-700 dark:bg-gray-900/95">
      {TABS.map(({ to, label, icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `${base} ${isActive ? active : idle}`}>
          {({ isActive }) => (<>
            <span className={`grid h-7 w-11 place-items-center rounded-full transition ${isActive ? "bg-blue-100 dark:bg-blue-900/40" : ""}`}>
              {(() => { const Icon = icon; return <Icon size={20} aria-hidden />; })()}
            </span>
            {label}
          </>)}
        </NavLink>
      ))}
      <button type="button" onClick={onMore} aria-label="More: open the full menu" className={`${base} ${idle}`}>
        <span className="grid h-7 w-11 place-items-center"><Menu size={20} aria-hidden /></span>
        More
      </button>
    </nav>
  );
}
