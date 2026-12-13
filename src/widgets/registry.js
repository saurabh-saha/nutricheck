import { Utensils, Droplet, Dumbbell, Flower2, Target } from "lucide-react";
import FoodWidget from "./FoodWidget";
import WaterWidget from "./WaterWidget";
import WorkoutWidget from "./WorkoutWidget";
import MeditationWidget from "./MeditationWidget";
import GoalTrackerWidget from "./GoalTrackerWidget";
import { orderWidgets } from "../utils/homeSummary";
import { ROUTES } from "../routes";

/**
 * Home is a dashboard in two sections; it renders this list and nothing else. Each page owns its summary (`Widget`, in this folder).
 * To add a feature to Home, add one entry to "today" (how it is going now) and, if it has a goal, a card in the goal tracker.
 * Fields of a widget:
 *   id      stable key (also used for tests and analytics)
 *   title   name shown on the tile and by screen readers
 *   icon    lucide icon
 *   route   the page a tap opens
 *   Widget  the component; it shows its own skeleton while loading (HomeTile / MiniTile do that for you)
 *   order   lower first; ties keep list order
 * A section may have a `hint()`: short text shown at the end of its heading.
 * Each section has a `layout`: "tiles" (2 across, HomeTile) for "how is your day going"; "board" (one full-width widget that draws itself) for the goal tracker.
 * The goal tracker (src/utils/goalTracker.js) replaces the old "your week" and "set your goals" rows: it reads the same data and says how each goal is going.
 * To make a new feature show up there, add a card in `buildGoalTracker`.
 */
export const HOME_SECTIONS = [
  {
    id: "today", title: "How is your day going?", layout: "tiles",
    widgets: orderWidgets([
      { id: "food", title: "Nutrition", icon: Utensils, route: ROUTES.nutrition, Widget: FoodWidget, order: 10 },
      { id: "workout", title: "Body", icon: Dumbbell, route: ROUTES.body, Widget: WorkoutWidget, order: 20 },
      { id: "water", title: "Hydration", icon: Droplet, route: ROUTES.hydration, Widget: WaterWidget, order: 30 },
      { id: "meditation", title: "Mind", icon: Flower2, route: ROUTES.mind, Widget: MeditationWidget, order: 40 },
    ]),
  },
  { id: "goals", title: "Goal tracker", layout: "board", ownHeader: true, /* the widget draws its own label row (with See all goals and the new badge) */ widgets: [{ id: "goal-tracker", title: "Goal tracker", icon: Target, route: ROUTES.nutritionGoals, Widget: GoalTrackerWidget }] },
];

