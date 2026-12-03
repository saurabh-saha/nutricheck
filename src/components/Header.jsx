import { Link } from "react-router-dom";
import ProfileMenu from "../components/ProfileMenu";
import { Menu } from "lucide-react";
import { auth } from "../utils/firebaseConfig";
import { useAuthState } from "react-firebase-hooks/auth";

export default function Header({ onMenuClick }) {
  const [user] = useAuthState(auth); // ✅ same hook as ProfileMenu

  return (
    // Stays at the top while the page scrolls (above the content, below the sidebar and dialogs).
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur dark:border-gray-700 dark:bg-gray-800/90">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-3 md:py-6">
        
        {/* Top Row: Menu + Logo + Profile */}
        <div className="flex justify-between items-center">

          {/* Left: Mobile Menu Button + Logo */}
          <div className="flex items-center gap-2">
            {/* Mobile hamburger */}
            <button
              type="button"
              aria-label="Open menu"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-blue-100 transition active:scale-95 active:bg-blue-100 md:hidden dark:bg-blue-900/30 dark:text-blue-200 dark:ring-blue-800/60 dark:active:bg-blue-900/50"
              onClick={onMenuClick}
            >
              <Menu size={22} strokeWidth={2.4} aria-hidden />
            </button>

            {/* Logo + Title clickable */}
            <Link
              to={user ? "/track" : "/"}
              className="flex items-center gap-2 hover:opacity-80"
            >
              <span className="text-2xl md:text-3xl">🥗</span>
              <h1 className="text-2xl font-bold md:text-3xl">NutriCheck</h1>
            </Link>
          </div>

          {/* Right: Profile Menu */}
          <ProfileMenu />
        </div>

      </div>
    </header>
  );
}
