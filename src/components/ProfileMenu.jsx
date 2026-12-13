import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { loginWithGoogle, logout, prepareLogout } from "../utils/firebaseLogin";
import { unsyncedMessage } from "../utils/deviceData";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { toast } from "../hooks/use-toast";
import { auth } from "../utils/firebaseConfig";
import { useAuthState } from "react-firebase-hooks/auth";
import { ROUTES } from "../routes";

export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const [user] = useAuthState(auth);
  const navigate = useNavigate();

  // Escape closes the menu (and gives the focus back to its button).
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); document.getElementById("account-menu-button")?.focus(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const [confirm, setConfirm] = useState(null); // { message } when logging out would lose data

  // Sign out, wipe this device, then reload on a fresh signed-out Home so no old numbers stay in memory.
  const finishLogout = async () => {
    setConfirm(null);
    await logout();
    window.location.replace(ROUTES.home);
  };

  const handleLogout = async () => {
    setOpen(false);
    toast({ title: "Saving your data…", description: "Checking everything is backed up before logging out." });
    const check = await prepareLogout();
    if (check.ok) await finishLogout();
    else setConfirm({ message: unsyncedMessage(check) });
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
        id="account-menu-button"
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

          <ul role="none" className="py-2 text-sm text-gray-700 dark:text-gray-200">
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
                <li>
                  <button type="button" role="menuitem" onClick={handleLogout} className="block w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700">
                    Logout
                  </button>
                </li>
              </>
            ) : (
              <>
                {/* Guests have goals too: the Profile page works without an account */}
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
              <li>
                <button type="button" role="menuitem" onClick={handleLogin} className="block w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700">
                  Login with Google
                </button>
              </li>
              </>
            )}
          </ul>
        </div>
      )}

      <Dialog open={Boolean(confirm)} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log out and delete this data?</DialogTitle>
            <DialogDescription>{confirm?.message}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button onClick={finishLogout} className="rounded-lg bg-red-600 px-4 py-2 text-white">Log out anyway</button>
            <button onClick={() => setConfirm(null)} className="rounded-lg border border-gray-300 px-4 py-2 dark:border-gray-600">Stay logged in</button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
