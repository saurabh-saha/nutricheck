import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Droplet, Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { WaterCardSkeleton } from "./skeletons";
import { useWater } from "../hooks/useWater";
import { GLASS_ML, WATER_UNITS, WATER_AMOUNTS, fmtWater, waterPct, glassFills, mlOf, stepAmount, fmtAmount } from "../utils/waterMath";

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

// One tumbler (wider at the top), filled from the bottom by `fill` (0 to 1). The next empty one carries a small + (`next`).
const GLASS = "M3 2.5h22l-2.6 28.2a2.4 2.4 0 0 1-2.4 2.2H8a2.4 2.4 0 0 1-2.4-2.2z"; // 28 x 36
function Glass({ fill, next, id }) {
  const top = 34 - fill * 30; // water surface y (34 = empty, 4 = full)
  return (
    <svg width="28" height="36" viewBox="0 0 28 36" className="shrink-0" aria-hidden focusable="false">
      <defs><clipPath id={`wg${id}`}><path d={GLASS} /></clipPath></defs>
      <path d={GLASS} className="fill-white dark:fill-gray-900" />
      {fill > 0 && (
        <g clipPath={`url(#wg${id})`}>
          <rect x="0" y={top} width="28" height="36" className="fill-sky-400" style={{ transition: "y .5s ease" }} />
          {fill < 1 && <rect x="0" y={top} width="28" height="1.6" className="fill-sky-200" />}
        </g>
      )}
      <path d={GLASS} fill="none" strokeWidth="2" strokeLinejoin="round" className={fill >= 1 ? "stroke-sky-400" : "stroke-sky-300 dark:stroke-sky-700"} />
      {next && <path d="M14 13v10M9 18h10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="text-sky-500 dark:text-sky-400" />}
    </svg>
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
 * Water for a day: how much so far, and glasses that fill up with a + until they are full. Tap a glass or the +
 * icon to open the amount picker (¼ glass, 1½ glasses, a bottle …). `date` is the day shown on the page.
 */
export default function WaterCard({ date, full = false }) {
  return <WaterCardView water={useWater(date)} full={full} />;
}

/** The card for state you already hold (the Water page shares one useWater with its ring and chart, so they move together). */
export function WaterCardView({ water: { ml, goal, add, loaded }, full = false }) {
  const [open, setOpen] = useState(false);
  const pct = waterPct(ml, goal);
  const done = ml >= goal;

  if (!loaded) return <WaterCardSkeleton />;

  // How many glasses are left, and the glasses for the Hydration page (at most 8 a row, in even rows).
  const left = Math.max(0, Math.ceil((goal - ml) / GLASS_ML));
  const fills = full ? glassFills(ml, goal) : [];
  const next = fills.findIndex((f) => f < 1);
  const perRow = Math.max(1, Math.ceil(fills.length / Math.ceil(fills.length / 8)));

  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Hydration">
      {/* The tile, title and bar: Home only. The Hydration page has the ring and the title above, so the card starts at the glasses */}
      {!full && (
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${done ? "bg-emerald-500" : "bg-sky-500"} text-white`}>
          <Droplet size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold">Hydration</span>
            <span className="text-gray-500 dark:text-gray-400"><b className="text-gray-900 dark:text-white">{fmtWater(ml)}</b> / {fmtWater(goal)}</span>
          </p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Water goal">
            <div className={`h-full rounded-full transition-all ${done ? "bg-emerald-500" : "bg-sky-500"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <Link to="/water" aria-label="Open water" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-700 shadow-sm active:scale-95 dark:bg-gray-700 dark:text-gray-100">
          <ChevronRight size={20} aria-hidden />
        </Link>
      </div>
      )}

      {/* On the Hydration page: every glass of the goal, filling up (even rows: 9 become 5 + 4); tap one to add */}
      {full && (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Add water. ${fmtWater(ml)} of ${fmtWater(goal)} so far`}
          className="grid w-full justify-items-center gap-y-2 rounded-xl active:opacity-70" style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }}>
          {fills.map((fill, i) => <Glass key={i} id={i} fill={fill} next={i === next} />)}
        </button>
      )}

      {/* One glass (the one being filled) and how many are left; tap to add */}
      <button type="button" onClick={() => setOpen(true)} aria-label={`Add water. ${fmtWater(ml)} of ${fmtWater(goal)} so far`}
        className={`${full ? "mt-4" : "mt-3"} flex w-full items-center gap-3 rounded-2xl bg-white/60 p-2 text-left active:opacity-70 dark:bg-gray-900/40`}>
        <span className="min-w-0 flex-1">
          {full && <span className="block text-sm"><b className="text-base">{fmtWater(ml)}</b> <span className="text-gray-500 dark:text-gray-400">/ {fmtWater(goal)}</span></span>}
          <span className="block text-sm font-semibold">{done ? "Goal reached" : `${left} more ${left === 1 ? "glass" : "glasses"} to go`}</span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">1 glass = {GLASS_ML} ml · tap to add</span>
        </span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-600 text-white" aria-hidden><Plus size={18} /></span>
      </button>

      <AddWaterSheet open={open} onOpenChange={setOpen} onAdd={add} />
    </section>
  );
}
