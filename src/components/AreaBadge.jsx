import { createElement } from "react";
import { Utensils, Droplet, Dumbbell, Flower2, History, HeartPulse } from "lucide-react";

// The four areas, each with its own icon and colour (the same ones as the Home tiles).
const AREAS = {
  nutrition: { icon: Utensils, tone: "bg-blue-500" },
  hydration: { icon: Droplet, tone: "bg-sky-500" },
  body: { icon: Dumbbell, tone: "bg-orange-500" },
  mind: { icon: Flower2, tone: "bg-violet-500" },
  health: { icon: HeartPulse, tone: "bg-rose-500" }, // lab reports (under Profile, not a tab)
  history: { icon: History, tone: "bg-slate-500" }, // the History pages: one colour whichever area is showing
};

/** The coloured icon tile beside an area page's title. area: "nutrition" | "hydration" | "body" | "mind" | "history"; `icon` swaps the glyph. */
export default function AreaBadge({ area, icon: override }) {
  const { icon, tone } = AREAS[area];
  return <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white ${tone}`} aria-hidden="true">{createElement(override || icon, { size: 18 })}</span>;
}
