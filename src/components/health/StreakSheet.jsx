import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Link } from "react-router-dom";
import { HEALTH_GOALS_PATH } from "../../utils/health/routes";
import { cycleStatus } from "../../utils/health/reportCycle";
import { COPY } from "../../utils/health/copy";

const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** What the streak pill means, in plain words: the streak, what counts, the last and next report, a link to the reminder setting (on the Goals page), and Add report. Read-only. */
export default function StreakSheet({ dates, today, months, onAdd, onClose }) {
  const c = cycleStatus(dates, today, months);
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
        <Link to={HEALTH_GOALS_PATH} onClick={onClose} className="inline-flex min-h-10 items-center text-xs font-semibold text-blue-600 underline dark:text-blue-400">{COPY.cycle.change}</Link>
        <button type="button" onClick={() => { onClose(); onAdd(); }} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white active:scale-[0.98]"><Plus size={16} aria-hidden /> Add report</button>
      </DialogContent>
    </Dialog>
  );
}
