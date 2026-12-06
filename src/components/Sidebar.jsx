import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { amIAdmin } from "../utils/videos";
import { ChevronLeft, ChevronRight, Menu, LayoutDashboard, Utensils, History, Dumbbell, CalendarRange, Video, Target, Droplet } from "lucide-react";
import MeditationIcon from "./MeditationIcon";

// Desktop only: phones use the bottom tab bar and its More sheet.
export default function Sidebar({ collapsed, toggleCollapse }) {
  const location = useLocation();
  // Admins (checked by the server) also see the videos page.
  const [admin, setAdmin] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => { amIAdmin().then(setAdmin); }), []);

  const navItems = [
    { path: "/", label: "Home", icon: <LayoutDashboard size={18} /> },
    { path: "/track", label: "Nutrition", icon: <Utensils size={18} /> },
    { path: "/workout", label: "Body", icon: <Dumbbell size={18} /> },
    { path: "/water", label: "Hydration", icon: <Droplet size={18} /> },
    { path: "/meditate", label: "Mind", icon: <MeditationIcon size={18} /> },
    { path: "/planner", label: "Workout plan", icon: <CalendarRange size={18} /> },
    { path: "/profile/nutrition", label: "Goals", icon: <Target size={18} /> },
    { path: "/history", label: "History", icon: <History size={18} /> },
    ...(admin ? [{ path: "/admin/videos", label: "Exercise videos", icon: <Video size={18} /> }] : []),
  ];

  return (
    <div
      className={`fixed top-0 left-0 hidden h-full bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 transition-all duration-300 md:block
        ${collapsed ? "w-16" : "w-64"} z-50`}
    >
      {/* Collapse / Expand Button */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
        {!collapsed && (
          <span className="flex items-center gap-2 font-bold text-lg text-gray-800 dark:text-gray-100">
            <Menu size={20} /> Menu
          </span>
        )}
        <button
          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
          onClick={toggleCollapse}
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>

      {/* Nav Items */}
      <nav className="mt-4 space-y-1">
        {navItems.map(item => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex items-center gap-3 px-4 py-2 rounded transition-colors duration-200 ${
              location.pathname === item.path
                ? "bg-gray-200 dark:bg-gray-700"
                : "hover:bg-gray-100 dark:hover:bg-gray-800"
            } text-gray-700 dark:text-gray-300`}
            title={collapsed ? item.label : undefined}
          >
            {item.icon}
            {!collapsed && <span>{item.label}</span>}
          </Link>
        ))}
      </nav>
    </div>
  );
}
