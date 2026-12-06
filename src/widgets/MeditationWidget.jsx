import { Flower2 } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { useMeditation } from "../hooks/useMeditation";
import { fmtMinutes, meditationPct } from "../utils/meditationMath";

/** Mind: today's meditation against the goal. Tap the tile to log a session on the Mind page. */
export default function MeditationWidget() {
  const { minutes, goal, met, streak, loaded } = useMeditation();
  return (
    <HomeTile title="Mind" icon={Flower2} tone="violet" to="/meditate" loading={!loaded}
      value={fmtMinutes(minutes)} pct={meditationPct(minutes, goal)} bar={met ? "bg-emerald-500" : "bg-violet-500"}
      caption={`of ${fmtMinutes(goal)}${streak > 0 ? ` · ${streak}d streak` : met ? " · done" : ""}`} />
  );
}
