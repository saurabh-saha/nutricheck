import { useState } from "react";
import { Flower2, Plus } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { AddMinutesSheet } from "../components/SessionsCard";
import { useMeditation } from "../hooks/useMeditation";
import { fmtMinutes, meditationPct } from "../utils/meditationMath";

/** Mind: today's meditation against the goal, with a small + that opens the minutes sheet. */
export default function MeditationWidget() {
  const { minutes, goal, met, streak, add, loaded } = useMeditation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <HomeTile title="Mind" icon={Flower2} tone="violet" to="/meditate" loading={!loaded}
        value={fmtMinutes(minutes)} pct={meditationPct(minutes, goal)} bar={met ? "bg-emerald-500" : "bg-violet-500"}
        caption={`of ${fmtMinutes(goal)}${streak > 0 ? ` · ${streak}d streak` : met ? " · done" : ""}`}
        action={<button type="button" onClick={() => setOpen(true)} aria-label="Add meditation" className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-600 text-white active:scale-95"><Plus size={15} aria-hidden /></button>} />
      <AddMinutesSheet open={open} onOpenChange={setOpen} defaultMinutes={goal} onAdd={add} />
    </>
  );
}
