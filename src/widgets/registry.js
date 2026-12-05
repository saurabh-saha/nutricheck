import { Utensils, Droplet, Dumbbell, Flower2, CalendarRange, Target, History } from "lucide-react";
import FoodWidget from "./FoodWidget";
import WaterWidget from "./WaterWidget";
import WorkoutWidget from "./WorkoutWidget";
import MeditationWidget from "./MeditationWidget";
import PlannerWidget from "./PlannerWidget";
import TargetsWidget from "./TargetsWidget";
import HistoryWidget from "./HistoryWidget";
import WeekWidget from "./WeekWidget";
import { orderWidgets } from "../utils/homeSummary";

/**
 * Home is a dashboard: it renders this list and nothing else. Each page owns its summary (`Widget`, in this folder).
 * To add a feature to Home, add one entry. Fields:
 *   id      stable key (also used for tests and analytics)
 *   title   name shown on the tile and by screen readers
 *   icon    lucide icon (same one the Sidebar uses)
 *   route   the page a tap opens
 *   Widget  the component; it shows its own skeleton while loading (HomeWidget does that for you)
 *   wide    true: full width on desktop (cards with controls); false: half width from the sm breakpoint
 *   order   lower first; ties keep list order
 */
export const HOME_WIDGETS = orderWidgets([
  { id: "food", title: "Food today", icon: Utensils, route: "/track", Widget: FoodWidget, wide: true, order: 10 },
  { id: "water", title: "Water", icon: Droplet, route: "/track", Widget: WaterWidget, wide: true, order: 20 },
  { id: "workout", title: "Workout", icon: Dumbbell, route: "/workout", Widget: WorkoutWidget, order: 40 },
  { id: "meditation", title: "Meditation", icon: Flower2, route: "/meditate", Widget: MeditationWidget, wide: true, order: 30 },
  { id: "planner", title: "Gym planner", icon: CalendarRange, route: "/planner", Widget: PlannerWidget, order: 50 },
  { id: "week", title: "This week", icon: Dumbbell, route: "/workout", Widget: WeekWidget, wide: true, order: 55 },
  { id: "targets", title: "Targets", icon: Target, route: "/profile/nutrition", Widget: TargetsWidget, order: 60 },
  { id: "history", title: "History", icon: History, route: "/history", Widget: HistoryWidget, order: 70 },
]);
