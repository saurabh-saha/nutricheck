import { useState } from "react";
import { Droplet, Plus } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import AddWaterSheet from "../components/AddWaterSheet";
import { useWater } from "../hooks/useWater";
import { getTodayDate } from "../utils/nutritionTracker";
import { fmtWater, waterPct, GLASS_ML } from "../utils/waterMath";

/** Hydration: today's water against the goal, with a small + that opens the amount sheet. */
export default function WaterWidget() {
  const { ml, goal, add, loaded } = useWater(getTodayDate());
  const [open, setOpen] = useState(false);
  const left = Math.max(0, Math.ceil((goal - ml) / GLASS_ML));
  return (
    <>
      <HomeTile title="Hydration" icon={Droplet} tone="sky" to="/water" loading={!loaded}
        value={fmtWater(ml)} pct={waterPct(ml, goal)} bar={ml >= goal ? "bg-emerald-500" : "bg-sky-500"}
        caption={ml >= goal ? `Goal of ${fmtWater(goal)} reached` : `of ${fmtWater(goal)} · ${left} to go`}
        action={<button type="button" onClick={() => setOpen(true)} aria-label="Add water" className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-600 text-white active:scale-95"><Plus size={15} aria-hidden /></button>} />
      <AddWaterSheet open={open} onOpenChange={setOpen} onAdd={add} />
    </>
  );
}
