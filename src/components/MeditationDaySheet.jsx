import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { MEDITATION_PRESETS, fmtMinutes, fmtTime, goalMet, dayTitle, normalizeDay } from "../utils/meditationMath";

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

/** One day's sessions: see them, remove one, or add minutes (past days included). `date` null = closed. */
export default function MeditationDaySheet({ date, today, days, goal, defaultMinutes, onAdd, onRemove, onClose }) {
  const [minutes, setMinutes] = useState(defaultMinutes);
  const day = normalizeDay(days?.[date]);
  const met = goalMet(day, goal);

  return (
    <Dialog open={Boolean(date)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">{date ? dayTitle(date, today) : ""}</DialogTitle>
          <p className="text-left text-sm text-gray-500 dark:text-gray-400">
            <b className={met ? "text-emerald-600 dark:text-emerald-400" : "text-gray-900 dark:text-white"}>{fmtMinutes(day.minutes)}</b> / {fmtMinutes(goal)}{met ? " · done" : ""}
          </p>
        </DialogHeader>

        {day.logs.length > 0 && (
          <ul className="divide-y divide-gray-200 rounded-2xl bg-white px-3 text-sm dark:divide-gray-700 dark:bg-gray-800">
            {[...day.logs].reverse().map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-1.5">
                <span className="flex-1 text-gray-500 dark:text-gray-400">{fmtTime(l.at)}</span>
                <span className="font-medium">{l.minutes} min</span>
                <button type="button" aria-label={`Remove ${l.minutes} min at ${fmtTime(l.at)}`}
                  onClick={() => { if (window.confirm(`Remove ${l.minutes} min logged at ${fmtTime(l.at)}?`)) onRemove(date, l.id); }}
                  className="rounded p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={() => setMinutes((m) => Math.max(1, m - 1))} disabled={minutes <= 1} aria-label="Less" className={roundBtn}><Minus size={16} /></button>
          <span className="min-w-[5rem] text-center text-3xl font-semibold tabular-nums" aria-live="polite">{minutes}<span className="text-base font-medium text-gray-500"> min</span></span>
          <button type="button" onClick={() => setMinutes((m) => Math.min(180, m + 1))} aria-label="More" className={roundBtn}><Plus size={16} /></button>
        </div>
        <div className="flex justify-center gap-1.5" role="radiogroup" aria-label="Length">
          {MEDITATION_PRESETS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={m === minutes} onClick={() => setMinutes(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${m === minutes ? "bg-violet-600 text-white" : "bg-white text-gray-600 dark:bg-gray-700 dark:text-gray-200"}`}>{m}</button>
          ))}
        </div>
        <button type="button" onClick={() => onAdd(date, minutes)} className="w-full rounded-2xl bg-violet-600 py-3.5 text-base font-semibold text-white active:scale-[0.98]">
          Add {fmtMinutes(minutes)}
        </button>
      </DialogContent>
    </Dialog>
  );
}
