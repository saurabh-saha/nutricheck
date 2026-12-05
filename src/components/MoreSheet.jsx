import { createElement, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { CalendarRange, Target, History, UserRound, Settings, Video, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { auth } from "../utils/firebaseConfig";
import { amIAdmin } from "../utils/videos";

const ITEMS = [
  { to: "/planner", label: "Gym planner", icon: CalendarRange },
  { to: "/profile/nutrition", label: "Nutrition targets", icon: Target },
  { to: "/history", label: "History", icon: History },
  { to: "/profile", label: "Profile", icon: UserRound },
  { to: "/settings", label: "Settings", icon: Settings },
];

/** Phone "More": a bottom sheet with the pages that are not in the tab bar. Tap outside, X or Esc closes it. */
export default function MoreSheet({ open, onOpenChange }) {
  const [admin, setAdmin] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => { amIAdmin().then(setAdmin).catch(() => {}); }), []);
  const items = admin ? [...ITEMS, { to: "/admin/videos", label: "Exercise videos", icon: Video }] : ITEMS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md grid-cols-[minmax(0,1fr)] gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">More</DialogTitle>
        </DialogHeader>
        <nav aria-label="More pages" className="space-y-1">
          {items.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={() => onOpenChange(false)} className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-3 text-sm font-medium active:scale-[0.99] dark:bg-gray-800">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-100">{createElement(Icon, { size: 18, "aria-hidden": true })}</span>
              <span className="flex-1">{label}</span>
              <ChevronRight size={18} className="text-gray-400" aria-hidden />
            </Link>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
