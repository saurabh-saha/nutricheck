// How the Goals page dresses each group and goal (F-734): an icon in a tinted circle and an accent colour per state, the area icon per goal.
// Kept out of the component files so they only export components.
import { AlertTriangle, CircleDashed, Clock, Hourglass, Check, Trophy, Utensils, Droplet, Dumbbell, Flower2, HeartPulse, Pill, Scale, Target } from "lucide-react";

export const GROUP_LOOK = {
  attention: { icon: AlertTriangle, bar: "bg-rose-500", tint: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" },
  almost: { icon: CircleDashed, bar: "bg-amber-500", tint: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300" },
  waiting: { icon: Clock, bar: "bg-indigo-500", tint: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300" },
  notStarted: { icon: Hourglass, bar: "bg-gray-400", tint: "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300" },
  onTrack: { icon: Check, bar: "bg-emerald-500", tint: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" },
  done: { icon: Trophy, bar: "bg-yellow-500", tint: "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/20 dark:text-yellow-300" },
};

/** The area icon, its colour, the tinted circle behind it(F-735). */
export const AREA_LOOK = {
  nutrition: { icon: Utensils, tone: "text-blue-600 dark:text-blue-400", tint: "bg-blue-100 dark:bg-blue-500/20" },
  hydration: { icon: Droplet, tone: "text-sky-600 dark:text-sky-400", tint: "bg-sky-100 dark:bg-sky-500/20" },
  body: { icon: Dumbbell, tone: "text-orange-600 dark:text-orange-400", tint: "bg-orange-100 dark:bg-orange-500/20" },
  mind: { icon: Flower2, tone: "text-violet-600 dark:text-violet-400", tint: "bg-violet-100 dark:bg-violet-500/20" },
  health: { icon: HeartPulse, tone: "text-rose-600 dark:text-rose-400", tint: "bg-rose-100 dark:bg-rose-500/20" },
  supplements: { icon: Pill, tone: "text-teal-600 dark:text-teal-400", tint: "bg-teal-100 dark:bg-teal-500/20" },
  weight: { icon: Scale, tone: "text-amber-600 dark:text-amber-400", tint: "bg-amber-100 dark:bg-amber-500/20" },
};
export const areaLook = (area) => AREA_LOOK[area] || { icon: Target, tone: "text-gray-600 dark:text-gray-300", tint: "bg-gray-100 dark:bg-gray-700" };

/** The small state dot on a chip. */
export const STATE_DOT = { onTrack: "bg-emerald-500", done: "bg-emerald-600", almost: "bg-amber-500", slipping: "bg-rose-500", waiting: "bg-indigo-400", notStarted: "bg-gray-400" };

/** The area a goal id belongs to, for its icon where only the id is known (a stored daily snapshot, F-760). */
export const GOAL_AREA = { water: "hydration", training: "body", mind: "mind", calories: "nutrition", weight: "weight", supplements: "supplements", sugar: "nutrition", saturatedFat: "nutrition", omega3: "nutrition" };
