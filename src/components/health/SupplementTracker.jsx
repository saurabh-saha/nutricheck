import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Check, Pencil, Plus } from "lucide-react";
import { SupplementBadge } from "../AreaBadge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { FOOD_SUPPLEMENTS_PATH } from "../../utils/health/routes";
import { historyPath } from "../../routes";
import { COPY } from "../../utils/health/copy";
import { fmtAmount, scheduleLabel } from "../../utils/health/supplements";
import { dotsLabel, missedDoses, supplementRows, titleName, trackerSummary } from "../../utils/health/supplementTracker";

const DOT = {
  done: "bg-emerald-500",
  missed: "border-2 border-amber-500 bg-transparent",
  pending: "border-2 border-gray-400 bg-transparent dark:border-gray-500",
  notDue: "bg-gray-300 dark:bg-gray-600 scale-50",
  before: "bg-transparent",
};
const MANY = 4; // from this many supplements the card lists only today's doses and a "Log a dose" button opens the rest in a sheet

/** The last seven days as small dots, inside a supplement's row. The label is for screen readers. */
export function MiniDays({ dots }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={dotsLabel(dots)}>
      {dots.map((d) => <span key={d.date} className={`h-2.5 w-2.5 rounded-full ${DOT[d.state]}`} />)}
    </span>
  );
}

/** One supplement: name, dose and schedule, when it is next due, the last seven days, and a big button to log a dose any time (tap again to undo). */
function DoseRow({ row, date, onTick }) {
  const { supp, name, taken, at, unscheduled, next, dots } = row;
  return (
    <li className="flex items-center gap-2 rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-medium">{name}</span>
        <span className="block text-xs text-gray-600 dark:text-gray-300">{fmtAmount(supp.dose.amount)} {supp.dose.unit} · {scheduleLabel(supp.schedule)}{supp.time ? ` · ${supp.time}` : ""}</span>
        {(next || unscheduled) && <span className="block text-xs text-gray-500 dark:text-gray-400">{unscheduled ? "Unscheduled dose today" : next}</span>}
        <span className="mt-1 block"><MiniDays dots={dots} /></span>
      </span>
      <button type="button" onClick={() => onTick(supp, date, !taken)} aria-pressed={taken} aria-label={`${name}: ${taken ? "taken, tap to undo" : "take now"}`}
        className={`flex min-h-14 min-w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3 text-xs font-semibold active:scale-95 ${taken ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-rose-500 text-white"}`}>
        <span className="flex items-center gap-1"><Check size={16} aria-hidden /> {taken ? COPY.tracker.taken : COPY.tracker.takeNow}</span>
        {taken && at && <span className="font-normal tabular-nums">{at}</span>}
      </button>
    </li>
  );
}

/** "Log a dose": every supplement in a bottom sheet, for when there are many. */
function LogSheet({ rows, date, onTick, onClose }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[85dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader><DialogTitle className="text-left text-lg">{COPY.tracker.log}</DialogTitle></DialogHeader>
        <ul className="space-y-1.5">{rows.map((r) => <DoseRow key={r.supp.id} row={r} date={date} onTick={onTick} />)}</ul>
        <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.supplements.note}</p>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The Supplements card on Nutrition, right under Vitamins & minerals: collapsed by default with a one-line summary. Every supplement is a row with a
 * big "Take now" button, so a dose can be logged any time (an off-schedule dose is recorded with its time and marked unscheduled). Adding, editing and
 * deleting a supplement happen only on the Food page ("Edit" goes there); "History" lists every dose. A record only: it never suggests a dose.
 */
export default function SupplementTracker({ supps, date, onTick }) {
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(false);
  const rows = supplementRows(supps, date);
  const many = rows.length >= MANY;
  const shown = many ? rows.filter((r) => r.due || r.taken) : rows;
  const missed = missedDoses(supps, date);
  return (
    <section className="rounded-2xl bg-gray-50 dark:bg-gray-800/70" aria-label={COPY.tracker.title}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl px-3 text-left focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">
        <span className="flex min-w-0 items-center gap-2"><SupplementBadge /><span className="min-w-0"><span className="block text-sm font-semibold">{COPY.tracker.title}</span><span className="block text-xs text-gray-500 dark:text-gray-400">{trackerSummary(supps, date)}</span></span></span>
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          {supps.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1">
              <p className="min-w-0 text-sm text-gray-600 dark:text-gray-300">{COPY.tracker.none}</p>
              <Link to={FOOD_SUPPLEMENTS_PATH} className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-rose-500 px-4 text-xs font-semibold text-white active:scale-95">{COPY.tracker.setUp}</Link>
            </div>
          ) : (
            <>
              {shown.length > 0 && <ul className="space-y-1.5">{shown.map((r) => <DoseRow key={r.supp.id} row={r} date={date} onTick={onTick} />)}</ul>}
              {many && <button type="button" onClick={() => setLogging(true)} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-white text-sm font-semibold text-rose-600 dark:bg-gray-900/60 dark:text-rose-300"><Plus size={14} aria-hidden /> {COPY.tracker.log}</button>}
              {missed.length > 0 && (
                <div className="rounded-2xl bg-amber-50 p-2.5 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
                  <ul>{missed.map((m) => <li key={m.supp.id} className="break-words">{titleName(m.supp.name)}: missed {m.day}</li>)}</ul>
                  <p className="text-xs">{COPY.tracker.missedNote}</p>
                </div>
              )}
              <div className="flex items-center justify-between">
                <Link to={historyPath("supplements", date)} className="flex min-h-11 items-center text-sm font-semibold text-blue-600 dark:text-blue-400">{COPY.tracker.history}</Link>
                <Link to={FOOD_SUPPLEMENTS_PATH} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Pencil size={14} aria-hidden /> {COPY.tracker.edit}</Link>
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.supplements.note}</p>
            </>
          )}
        </div>
      )}
      {logging && <LogSheet rows={rows} date={date} onTick={onTick} onClose={() => setLogging(false)} />}
    </section>
  );
}
