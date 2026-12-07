import { useState } from "react";
import { createPortal } from "react-dom";
import { UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { loginWithGoogle, logout } from "../utils/firebaseLogin";
import { auth } from "../utils/firebaseConfig";
import { useAuthState } from "react-firebase-hooks/auth";
import { ROUTES } from "../routes";

export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const [user] = useAuthState(auth);
  const navigate = useNavigate();

  const handleLogout = async () => {
    setOpen(false);
    await logout(); // wait for Firebase to sign out
    navigate("/");  // then redirect
  };

  const handleLogin = async () => {
    setOpen(false);
    await loginWithGoogle();
    navigate(ROUTES.nutrition);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        aria-label={user ? `Account menu for ${user.displayName || user.email}` : "Account menu"}
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-50 text-blue-700 ring-1 ring-blue-100 transition active:scale-95 dark:bg-blue-900/30 dark:text-blue-200 dark:ring-blue-800/60"
      >
        {user?.photoURL
          ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          : user
            ? <span className="text-base font-bold" aria-hidden>{(user.displayName || user.email || "?").trim()[0].toUpperCase()}</span>
            : <UserRound size={20} strokeWidth={2.2} aria-hidden />}
      </button>

      {/* In the body, not here: the header's backdrop-blur would shrink a fixed overlay to the header's own size */}
      {open && createPortal(<button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-[35] cursor-default" onClick={() => setOpen(false)} />, document.body)}
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800">
          <div className="px-4 py-2 border-b border-gray-200 dark:border-gray-700">
            {user ? (
              <p className="text-sm text-gray-600 dark:text-gray-300">{user.email}</p>
            ) : (
              <p className="text-sm text-gray-500 italic">Not logged in</p>
            )}
          </div>

          <ul className="py-2 text-sm text-gray-700 dark:text-gray-200">
            {user ? (
              <>
                <li>
                  <Link
                    to="/profile"
                    className="block px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700"
                    onClick={() => setOpen(false)}
                  >
                    Profile
                  </Link>
                </li>
                <li>
                  <Link
                    to="/settings"
                    className="block px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700"
                    onClick={() => setOpen(false)}
                  >
                    Settings
                  </Link>
                </li>
                <li
                  onClick={handleLogout}
                  className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
                >
                  Logout
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link
                    to="/settings"
                    className="block px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700"
                    onClick={() => setOpen(false)}
                  >
                    Settings
                  </Link>
                </li>
              <li
                onClick={handleLogin}
                className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
              >
                Login with Google
              </li>
              </>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
