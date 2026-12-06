import { createElement } from "react";
import { Utensils, Droplet, Dumbbell } from "lucide-react";
import MeditationIcon from "./MeditationIcon";

// The four areas, each with its own icon and colour (the same ones as the Home tiles).
const AREAS = {
  nutrition: { icon: Utensils, tone: "bg-blue-500" },
  hydration: { icon: Droplet, tone: "bg-sky-500" },
  body: { icon: Dumbbell, tone: "bg-orange-500" },
  mind: { icon: MeditationIcon, tone: "bg-violet-500" },
};

/** The coloured icon tile beside an area page's title. area: "nutrition" | "hydration" | "body" | "mind" */
export default function AreaBadge({ area }) {
  const { icon, tone } = AREAS[area];
  return <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white ${tone}`} aria-hidden="true">{createElement(icon, { size: 18 })}</span>;
}
