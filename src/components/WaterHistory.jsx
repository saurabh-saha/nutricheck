import { Droplet } from "lucide-react";
import { loadProfile } from "../utils/profile";
import { getWaterDays, saveWaterDay } from "../utils/water";
import { waterGoalOf, fmtWater, editLog, removeLog, fmtTime } from "../utils/waterMath";
import HabitHistory from "./HabitHistory";

const CFG = {
  noun: "drink", nouns: "drinks", unit: "ml", field: "ml", step: 50, inputLabel: "Water in ml", icon: Droplet, tone: "bg-sky-500",
  defaultGoal: waterGoalOf(null),
  loadGoal: () => loadProfile().then((p) => waterGoalOf(p)),
  loadDays: () => getWaterDays(),
  saveDay: (date, d) => saveWaterDay(date, d),
  fmtTotal: fmtWater, editLog, removeLog, fmtTime,
  empty: ["No water logged yet. Add some from", "/hydration", "Hydration"],
  placeholder: "Search water or dates (e.g. 2026-11)",
};

/** Water by day, newest first: what was drunk against the goal, with edit and remove. */
export default function WaterHistory({ switcher }) {
  return <HabitHistory switcher={switcher} cfg={CFG} />;
}
