// One icon (and a quiet colour) per tracked nutrient, used on the Nutrition tiles, the nutrient sheets, the weekly chart's More menu, the Goals rows
// and the Goal tracker's nutrient cards, so each nutrient is recognisable everywhere. Tones are tinted, not solid, and only used here.
import { Candy, Droplets, Fish, Sun, Magnet, Bone, Zap, Citrus, Leaf, Waves, Activity, Shield } from "lucide-react";
import { ALL_EXTRA_KEYS } from "../nutrientExtras.js";

// Tailwind needs whole class names, so the tones are spelled out.
const TONES = {
  pink: "bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  yellow: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  stone: "bg-stone-200 text-stone-700 dark:bg-stone-700/60 dark:text-stone-200",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  orange: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
  green: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  cyan: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300",
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300",
  indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
};

export const NUTRIENT_ICONS = {
  sugar: { icon: Candy, tone: TONES.pink },
  saturatedFat: { icon: Droplets, tone: TONES.amber },
  omega3: { icon: Fish, tone: TONES.sky },
  epaDha: { icon: Fish, tone: TONES.sky },
  vitaminD: { icon: Sun, tone: TONES.yellow },
  iron: { icon: Magnet, tone: TONES.rose },
  calcium: { icon: Bone, tone: TONES.stone },
  vitaminB12: { icon: Zap, tone: TONES.violet },
  vitaminC: { icon: Citrus, tone: TONES.orange },
  potassium: { icon: Leaf, tone: TONES.green },
  sodium: { icon: Waves, tone: TONES.cyan },
  magnesium: { icon: Activity, tone: TONES.teal },
  zinc: { icon: Shield, tone: TONES.indigo },
};

/** The nutrient keys a person can track (the extras and the vitamins and minerals): each needs an icon. */
export const TRACKED_NUTRIENTS = ALL_EXTRA_KEYS;
export const nutrientIcon = (key) => NUTRIENT_ICONS[key] || null;
