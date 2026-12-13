import { Droplet } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { useWater } from "../hooks/useWater";
import { getTodayDate } from "../utils/nutritionTracker";
import { fmtWater, fmtWaterLeft, waterPct } from "../utils/waterMath";
import { useGoalsSet } from "../hooks/useGoalsSet";
import { ROUTES } from "../routes";

/** Hydration: today's water against the goal. Tap the tile to add water on the Hydration page. */
export default function WaterWidget() {
  const { ml, goal, loaded } = useWater(getTodayDate());
  const goals = useGoalsSet();
  const usingDefault = goals.loaded && !goals.set;
  return (
    <HomeTile title="Hydration" icon={Droplet} tone="sky" to={ROUTES.hydration} loading={!loaded}
      value={fmtWater(ml)} pct={usingDefault ? 0 : waterPct(ml, goal)} bar={ml >= goal ? "bg-emerald-500" : "bg-sky-500"}
      caption={usingDefault ? `Default ${fmtWater(goal)} · set yours` : ml >= goal ? `Goal of ${fmtWater(goal)} reached` : `of ${fmtWater(goal)} · ${fmtWaterLeft(goal - ml)} to go`} />
  );
}
