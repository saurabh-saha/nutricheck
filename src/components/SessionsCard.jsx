import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import ListCard, { ListRow } from "./ListCard";
import AddButton from "./AddButton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { MEDITATION_PRESETS, MEDITATION_MAX, fmtMinutes, fmtTime } from "../utils/meditationMath";
import MeditationIcon from "./MeditationIcon";

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

/** Add minutes like water: a stepper, a few presets and one button that says what it will do. */
export function AddMinutesSheet({ open, onOpenChange, defaultMinutes, onAdd }) {
  const [len, setLen] = useState(defaultMinutes);
  const sent = useRef(false);
  // Start from the goal each time it opens (not by re-keying: that would cut the close animation)
  useEffect(() => { if (open) { setLen(defaultMinutes); sent.current = false; } }, [open, defaultMinutes]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Add meditation</DialogTitle>
        </DialogHeader>
        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={() => setLen(Math.max(1, len - 1))} disabled={len <= 1} aria-label="Less" className={roundBtn}><Minus size={16} /></button>
          <span className="min-w-[5rem] text-center text-3xl font-semibold tabular-nums" aria-live="polite">{len}<span className="text-base font-medium text-gray-500"> min</span></span>
          <button type="button" onClick={() => setLen(Math.min(MEDITATION_MAX * 3, len + 1))} aria-label="More" className={roundBtn}><Plus size={16} /></button>
        </div>
        <div className="flex justify-center gap-1.5" role="radiogroup" aria-label="Length">
          {MEDITATION_PRESETS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={m === len} onClick={() => setLen(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${m === len ? "bg-violet-600 text-white" : "bg-white text-gray-600 dark:bg-gray-700 dark:text-gray-200"}`}>{m}</button>
          ))}
        </div>
        <button type="button" onClick={() => { if (sent.current) return; sent.current = true; onAdd(len); onOpenChange(false); }} className="w-full rounded-2xl bg-violet-600 py-3.5 text-base font-semibold text-white active:scale-[0.98]">Add {fmtMinutes(len)}</button>
      </DialogContent>
    </Dialog>
  );
}

/** The day's meditation laid out like the water and the meals: a heading with the total and its own Add, one row per session. */
export default function SessionsCard({ minutes, logs, goal, onAdd }) {
  const [open, setOpen] = useState(false);
  return (
    <ListCard aria-label="Meditation">
      <ListRow first>
        <div className="flex items-center gap-2">
          <MeditationIcon size={18} className="text-violet-600 dark:text-violet-400" aria-hidden />
          <span className="font-semibold">Meditation</span>
          {minutes > 0 && <span className="text-sm text-gray-500 dark:text-gray-400">· {fmtMinutes(minutes)}</span>}
          <AddButton className="ml-auto" ariaLabel="Add meditation" onClick={() => setOpen(true)} />
        </div>
        {logs.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {[...logs].reverse().map((l) => (
              <li key={l.id} className="flex items-center gap-3 rounded-2xl bg-white/60 p-1.5 dark:bg-gray-900/40">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500 text-white"><MeditationIcon size={18} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">Meditation</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">{fmtTime(l.at)}</span>
                </span>
                <span className="pr-2 text-sm font-semibold">{fmtMinutes(l.minutes)}</span>
              </li>
            ))}
          </ul>
        )}
      </ListRow>
      <AddMinutesSheet open={open} onOpenChange={setOpen} defaultMinutes={goal} onAdd={onAdd} />
    </ListCard>
  );
}
