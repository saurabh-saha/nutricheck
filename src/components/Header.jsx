import { Link, useLocation, useNavigate } from "react-router-dom";
import { parentRoute } from "../routes";
import ProfileMenu from "../components/ProfileMenu";
import { ChevronLeft } from "lucide-react";
import Logo from "./Logo";

export default function Header() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // Back goes to the page you came from; opened directly, reloaded or after a redirect (no earlier page in the app), it goes to the page's parent
  // (Food -> Your goals, Health goals -> Health, ...), and Home for the rest.
  // React Router counts the pages visited in this tab (history.state.idx); a replace never adds one, so a redirect landing is idx 0.
  const goBack = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(parentRoute(pathname, search)));
  return (
    // Stays at the top while the page scrolls (above the content, below the sidebar and dialogs).
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur dark:border-gray-700 dark:bg-gray-800/90">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-3 md:py-4">
        
        {/* Top Row: Menu + Logo + Profile */}
        <div className="flex items-center justify-between gap-2">

          {/* Left: Mobile Menu Button + Logo */}
          <div className="flex min-w-0 items-center gap-3">
            {pathname !== "/" && (
              <button type="button" onClick={goBack} aria-label="Back"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-700 transition active:scale-95 dark:bg-gray-700/60 dark:text-gray-100">
                <ChevronLeft size={24} strokeWidth={2.4} aria-hidden />
              </button>
            )}

            {/* Logo + name + tagline: one link to Home */}
            <Link to="/" aria-label="NutriCheck home" className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <Logo size={40} />
              <span className="min-w-0 leading-tight">
                <span className="block text-xl font-extrabold tracking-tight md:text-2xl">Nutri<span className="bg-gradient-to-r from-blue-500 to-emerald-400 bg-clip-text text-transparent">Check</span></span>
                <span className={`${pathname === "/" ? "block" : "hidden md:block"} truncate text-[11px] text-gray-500 md:text-xs dark:text-gray-400`}>Food, workouts &amp; habits in one place</span>
              </span>
            </Link>
          </div>

          {/* Right: Profile Menu */}
          <ProfileMenu />
        </div>

      </div>
    </header>
  );
}
