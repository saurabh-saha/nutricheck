import { Utensils, Droplet, Dumbbell } from "lucide-react";
import FoodWidget from "./FoodWidget";
import WaterWidget from "./WaterWidget";
import WorkoutWidget from "./WorkoutWidget";
import MeditationWidget from "./MeditationWidget";
import GoalsWidget from "./GoalsWidget";
import ReviewWidget from "./ReviewWidget";
import { orderWidgets } from "../utils/homeSummary";
import MeditationIcon from "../components/MeditationIcon";

/**
 * Home is a dashboard in three sections; it renders this list and nothing else. Each page owns its summary (`Widget`, in this folder).
 * To add a feature to Home, add one entry to "today" (how it is going now) and mention it in the goals and week-review widgets.
 * Fields of a widget:
 *   id      stable key (also used for tests and analytics)
 *   title   name shown on the tile and by screen readers
 *   icon    lucide icon (same one the Sidebar uses)
 *   route   the page a tap opens
 *   Widget  the component; it shows its own skeleton while loading (HomeWidget / RowsCard do that for you)
 *   wide    true: full width on desktop (cards with controls); false: half width from the sm breakpoint
 *   order   lower first; ties keep list order
 */
export const HOME_SECTIONS = [
  {
    id: "today", title: "How is your day going?",
    widgets: orderWidgets([
      { id: "food", title: "Nutrition", icon: Utensils, route: "/track", Widget: FoodWidget, wide: true, order: 10 },
      { id: "workout", title: "Body", icon: Dumbbell, route: "/workout", Widget: WorkoutWidget, wide: true, order: 20 },
      { id: "water", title: "Hydration", icon: Droplet, route: "/water", Widget: WaterWidget, wide: true, order: 30 },
      { id: "meditation", title: "Mind", icon: MeditationIcon, route: "/meditate", Widget: MeditationWidget, wide: true, order: 40 },
    ]),
  },
  { id: "goals", title: "Set your goals", widgets: [{ id: "goals", title: "Your goals", icon: Utensils, route: "/profile/nutrition", Widget: GoalsWidget, wide: true }] },
  { id: "week", title: "Your week", widgets: [{ id: "review", title: "Your week", icon: Dumbbell, route: "/history", Widget: ReviewWidget, wide: true }] },
];

export const HOME_WIDGETS = HOME_SECTIONS.flatMap((s) => s.widgets);
