import { Droplet } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { useWater } from "../hooks/useWater";
import { getTodayDate } from "../utils/nutritionTracker";
import { fmtWater, waterPct, GLASS_ML } from "../utils/waterMath";
import { ROUTES } from "../routes";

/** Hydration: today's water against the goal. Tap the tile to add water on the Hydration page. */
export default function WaterWidget() {
  const { ml, goal, loaded } = useWater(getTodayDate());
  const left = Math.max(0, Math.ceil((goal - ml) / GLASS_ML));
  return (
    <HomeTile title="Hydration" icon={Droplet} tone="sky" to={ROUTES.hydration} loading={!loaded}
      value={fmtWater(ml)} pct={waterPct(ml, goal)} bar={ml >= goal ? "bg-emerald-500" : "bg-sky-500"}
      caption={ml >= goal ? `Goal of ${fmtWater(goal)} reached` : `of ${fmtWater(goal)} · ${left} to go`} />
  );
}
