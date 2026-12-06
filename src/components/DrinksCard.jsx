import { useState } from "react";
import { Droplet } from "lucide-react";
import ListCard, { ListRow } from "./ListCard";
import AddButton from "./AddButton";
import { AddWaterSheet } from "./WaterCard";
import { fmtWater, fmtTime, GLASS_ML } from "../utils/waterMath";

/** The day's drinks laid out like the meals on Nutrition: a heading with the total and its own Add, the drinks under it. */
export default function DrinksCard({ water, date, isToday }) {
  const [open, setOpen] = useState(false);
  const logs = water.days[date]?.logs ?? [];
  return (
    <ListCard aria-label="Drinks">
      <ListRow first>
        <div className="flex items-center gap-2">
          <Droplet size={18} className="text-sky-600 dark:text-sky-400" aria-hidden />
          <span className="font-semibold">{isToday ? "Today's water" : "Water that day"}</span>
          {water.ml > 0 && <span className="text-sm text-gray-500 dark:text-gray-400">· {fmtWater(water.ml)}</span>}
          <AddButton className="ml-auto" ariaLabel="Add water" onClick={() => setOpen(true)} />
        </div>
        {logs.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {[...logs].reverse().map((l) => (
              <li key={l.id} className="flex items-center gap-3 rounded-2xl bg-white/60 p-1.5 dark:bg-gray-900/40">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-500 text-white"><Droplet size={16} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{fmtWater(l.ml)}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">{fmtTime(l.at)}</span>
                </span>
                <span className="pr-2 text-sm font-semibold">{Math.round((l.ml / GLASS_ML) * 10) / 10} {l.ml === GLASS_ML ? "glass" : "glasses"}</span>
              </li>
            ))}
          </ul>
        )}
      </ListRow>
      <AddWaterSheet open={open} onOpenChange={setOpen} onAdd={water.add} />
    </ListCard>
  );
}
