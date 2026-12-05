import { Link } from "react-router-dom";
import ProfileMenu from "../components/ProfileMenu";
import Logo from "./Logo";

export default function Header() {
  return (
    // Stays at the top while the page scrolls (above the content, below the sidebar and dialogs).
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur dark:border-gray-700 dark:bg-gray-800/90">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-2 md:py-4">
        
        {/* Top Row: Menu + Logo + Profile */}
        <div className="flex items-center justify-between gap-2">

          {/* Left: Mobile Menu Button + Logo */}
          <div className="flex min-w-0 items-center gap-2">
            {/* Logo + name + tagline: one link to Home */}
            <Link to="/" aria-label="NutriCheck home" className="flex min-w-0 items-center gap-2.5 rounded-xl hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <Logo size={36} className="md:h-10 md:w-10" />
              <span className="min-w-0 leading-tight">
                <span className="block text-xl font-bold md:text-2xl">NutriCheck</span>
                <span className="block truncate text-[11px] text-gray-500 md:text-xs dark:text-gray-400">Food, workouts &amp; habits in one place</span>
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
