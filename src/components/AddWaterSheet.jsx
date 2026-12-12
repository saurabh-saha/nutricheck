import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { WATER_UNITS, WATER_AMOUNTS, fmtWater, mlOf, stepAmount, fmtAmount } from "../utils/waterMath";

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

/** Add water like food: an amount (¼, ½, 1, 1¼, 1½ …) in glasses, bottles or litres. */
export default function AddWaterSheet({ open, onOpenChange, onAdd }) {
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState("glass");
  const sent = useRef(false);
  useEffect(() => { if (open) sent.current = false; }, [open]);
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

        <button type="button" onClick={() => { if (sent.current) return; sent.current = true; onAdd(ml); onOpenChange(false); }}
          className="w-full rounded-2xl bg-sky-600 py-3.5 text-base font-semibold text-white active:scale-[0.98]">
          Add {fmtWater(ml)}
        </button>
      </DialogContent>
    </Dialog>
  );
}
