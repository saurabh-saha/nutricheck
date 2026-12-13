import { Flower2 } from "lucide-react";
import { getMeditationDays, saveMeditationDay, getMeditationGoal } from "../utils/meditation";
import { meditationGoalOf, fmtMinutes, editLog, removeLog, fmtTime } from "../utils/meditationMath";
import HabitHistory from "./HabitHistory";

const CFG = {
  noun: "session", nouns: "sessions", unit: "min", field: "minutes", step: 1, inputLabel: "Minutes", icon: Flower2, tone: "bg-violet-500",
  defaultGoal: meditationGoalOf(null),
  loadGoal: () => getMeditationGoal(),
  loadDays: () => getMeditationDays(),
  saveDay: (date, d) => saveMeditationDay(date, d),
  fmtTotal: fmtMinutes, editLog, removeLog, fmtTime,
  empty: ["No meditation logged yet. Log a session from", "/mind", "Mind"],
  placeholder: "Search meditation or dates (e.g. 2026-11)",
};

/** Meditation by day, newest first: minutes against the goal, each session with its time, with edit and remove. */
export default function MeditationHistory({ switcher }) {
  return <HabitHistory switcher={switcher} cfg={CFG} />;
}
