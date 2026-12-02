import { useState } from "react";
import { Droplet, Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { useWater } from "../hooks/useWater";
import { GLASS_ML, WATER_UNITS, WATER_AMOUNTS, fmtWater, waterPct, glassFills, mlOf, stepAmount, fmtAmount } from "../utils/waterMath";

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

// One glass, filled from the bottom by `fill` (0 to 1).
function Glass({ fill }) {
  return (
    <span className="relative h-9 w-6 shrink-0 overflow-hidden rounded-b-lg rounded-t-sm border-2 border-sky-300 bg-white dark:border-sky-700 dark:bg-gray-900" aria-hidden>
      <span className="absolute inset-x-0 bottom-0 bg-sky-400 transition-all duration-500" style={{ height: `${fill * 100}%` }} />
    </span>
  );
}

/** Add water like food: an amount (¼, ½, 1, 1¼, 1½ …) in glasses, bottles or litres. */
function AddWaterSheet({ open, onOpenChange, onAdd }) {
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState("glass");
  const ml = mlOf(quantity, unit);
  const info = WATER_UNITS.find((u) => u.key === unit);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Add water</DialogTitle>
        </DialogHeader>

        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={() => setQuantity(stepAmount(quantity, -1))} disabled={quantity <= WATER_AMOUNTS[0]} aria-label="Less" className={roundBtn}><Minus size={16} /></button>
          <span className="min-w-[3.5rem] text-center text-3xl font-semibold tabular-nums" aria-live="polite">{fmtAmount(quantity)}</span>
          <button type="button" onClick={() => setQuantity(stepAmount(quantity, 1))} disabled={quantity >= WATER_AMOUNTS[WATER_AMOUNTS.length - 1]} aria-label="More" className={roundBtn}><Plus size={16} /></button>
        </div>

        <div className="flex justify-center gap-1" role="radiogroup" aria-label="Unit">
          {WATER_UNITS.map((u) => (
            <button key={u.key} type="button" role="radio" aria-checked={u.key === unit} onClick={() => setUnit(u.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${u.key === unit ? "bg-sky-600 text-white" : "text-gray-600 hover:bg-white/60 dark:text-gray-300 dark:hover:bg-gray-800"}`}>
              {u.label}
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-gray-500 dark:text-gray-400">1 {info.label.toLowerCase()} = {fmtWater(info.ml)}</p>

        <button type="button" onClick={() => { onAdd(ml); onOpenChange(false); }}
          className="w-full rounded-2xl bg-sky-600 py-3.5 text-base font-semibold text-white active:scale-[0.98]">
          Add {fmtWater(ml)}
        </button>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Water for a day: how much so far, glasses that fill up, and quick buttons. "+ 1 glass" is one tap;
 * "Add" opens the amount picker (¼ glass, 1½ glasses, a bottle …); the minus takes the last glass back.
 * `date` is the day shown on the page.
 */
export default function WaterCard({ date }) {
  const { ml, goal, add } = useWater(date);
  const [open, setOpen] = useState(false);
  const pct = waterPct(ml, goal);
  const done = ml >= goal;

  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Water">
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${done ? "bg-emerald-500" : "bg-sky-500"} text-white`}>
          <Droplet size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold">Water</span>
            <span className="text-gray-500 dark:text-gray-400"><b className="text-gray-900 dark:text-white">{fmtWater(ml)}</b> / {fmtWater(goal)}</span>
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Water goal">
            <div className={`h-full rounded-full transition-all ${done ? "bg-emerald-500" : "bg-sky-500"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" aria-label={`${fmtWater(ml)} of ${fmtWater(goal)}`}>
        {glassFills(ml, goal).map((fill, i) => <Glass key={i} fill={fill} />)}
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">1 glass = {GLASS_ML} ml</p>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => add(-GLASS_ML)} disabled={ml <= 0} aria-label="Take back a glass"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-gray-500 active:scale-95 disabled:opacity-40 dark:bg-gray-900">
          <Minus size={16} aria-hidden />
        </button>
        <button type="button" onClick={() => add(GLASS_ML)}
          className="flex-1 rounded-xl bg-sky-100 py-2 text-sm font-semibold text-sky-800 active:scale-95 dark:bg-sky-500/15 dark:text-sky-200">
          + 1 glass
        </button>
        <button type="button" onClick={() => setOpen(true)}
          className="flex-1 rounded-xl bg-sky-600 py-2 text-sm font-semibold text-white active:scale-95">
          Add…
        </button>
      </div>

      <AddWaterSheet open={open} onOpenChange={setOpen} onAdd={add} />
    </section>
  );
}
