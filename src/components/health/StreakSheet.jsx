import { Check, X, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { cycleStatus, cycleHistory, INTERVALS } from "../../utils/health/reportCycle";
import { COPY } from "../../utils/health/copy";

const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const short = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: "short", year: "2-digit" });
const CHIP = {
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  missed: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
  upcoming: "border border-dashed border-gray-300 text-gray-600 dark:border-gray-600 dark:text-gray-300",
  overdue: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100",
};

/** What the streak pill means, in plain words: the streak, what counts, the last and next report, the recent cycles, the interval, and Add report. */
export default function StreakSheet({ dates, today, months, onMonths, onAdd, onClose }) {
  const c = cycleStatus(dates, today, months);
  const history = cycleHistory(dates, today, months);
  const last = [...dates].sort().pop();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[90dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">{c.state === "none" ? COPY.cycle.none : COPY.cycle.streak(c.streak)}</DialogTitle>
        </DialogHeader>
        <p className="text-sm">{COPY.cycle.what(months)}</p>
        {last && (
          <div className="space-y-0.5 rounded-2xl bg-white p-3 text-sm dark:bg-gray-800">
            <p>Last report: <b className="font-semibold">{fmt(last)}</b></p>
            <p>Next report due <b className="font-semibold">{fmt(c.due)}</b> <span className="text-gray-500 dark:text-gray-400">({c.label.replace(/^due /, "")})</span></p>
          </div>
        )}
        {history.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Recent cycles</p>
            <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Recent cycles">
              {history.map((h) => (
                <li key={h.from + h.to} className={`flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium ${CHIP[h.state]}`}>
                  {h.state === "done" ? <Check size={12} aria-hidden /> : h.state === "missed" ? <X size={12} aria-hidden /> : null}
                  <span>{short(h.from)} to {short(h.to)}</span><span className="sr-only">{h.state}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">{COPY.cycle.reset}</p>
          </div>
        )}
        <div>
          <p className="text-sm font-medium">{COPY.cycle.interval}</p>
          <div className="mt-1 flex gap-1.5" role="radiogroup" aria-label="Reminder interval">
            {INTERVALS.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={months === n} onClick={() => onMonths(n)} className={`min-h-10 flex-1 rounded-full px-3 text-sm font-medium ${months === n ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{n} months</button>
            ))}
          </div>
        </div>
        <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.cycle.cadence}</p>
        <button type="button" onClick={() => { onClose(); onAdd(); }} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white active:scale-[0.98]"><Plus size={16} aria-hidden /> Add report</button>
      </DialogContent>
    </Dialog>
  );
}
