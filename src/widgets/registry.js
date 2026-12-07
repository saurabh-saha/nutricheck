import { Utensils, Droplet, Dumbbell, Flower2, HeartPulse } from "lucide-react";
import HealthWidget from "./HealthWidget";
import { HEALTH_PATH } from "../utils/health/routes";
import FoodWidget from "./FoodWidget";
import WaterWidget from "./WaterWidget";
import WorkoutWidget from "./WorkoutWidget";
import MeditationWidget from "./MeditationWidget";
import GoalsWidget from "./GoalsWidget";
import ReviewWidget from "./ReviewWidget";
import { orderWidgets, weekRange } from "../utils/homeSummary";

/**
 * Home is a dashboard in three sections; it renders this list and nothing else. Each page owns its summary (`Widget`, in this folder).
 * To add a feature to Home, add one entry to "today" (how it is going now) and mention it in the goals and week-review widgets.
 * Fields of a widget:
 *   id      stable key (also used for tests and analytics)
 *   title   name shown on the tile and by screen readers
 *   icon    lucide icon
 *   route   the page a tap opens
 *   Widget  the component; it shows its own skeleton while loading (HomeTile / MiniTile do that for you)
 *   order   lower first; ties keep list order
 * A section may have a `hint()`: short text shown at the end of its heading (the week shows its first and last day).
 * Each section has a `layout`: "tiles" (2 across, HomeTile) for "how is your day going"; "mini" (4 across, MiniTile) for the week and the goals.
 */
export const HOME_SECTIONS = [
  {
    id: "today", title: "How is your day going?", layout: "tiles",
    widgets: orderWidgets([
      { id: "food", title: "Nutrition", icon: Utensils, route: "/track", Widget: FoodWidget, order: 10 },
      { id: "workout", title: "Body", icon: Dumbbell, route: "/workout", Widget: WorkoutWidget, order: 20 },
      { id: "water", title: "Hydration", icon: Droplet, route: "/water", Widget: WaterWidget, order: 30 },
      { id: "meditation", title: "Mind", icon: Flower2, route: "/meditate", Widget: MeditationWidget, order: 40 },
      { id: "health", title: "Health", icon: HeartPulse, route: HEALTH_PATH, Widget: HealthWidget, order: 50 },
    ]),
  },
  { id: "week", title: "Your week", layout: "mini", hint: () => weekRange(), widgets: [{ id: "review", title: "Your week", icon: Dumbbell, route: "/history", Widget: ReviewWidget }] },
  { id: "goals", title: "Set your goals", layout: "mini", widgets: [{ id: "goals", title: "Your goals", icon: Utensils, route: "/profile/nutrition", Widget: GoalsWidget }] },
];

