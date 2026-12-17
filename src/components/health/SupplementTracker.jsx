import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Check, Pencil, Plus } from "lucide-react";
import { SupplementBadge } from "../AreaBadge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { FOOD_SUPPLEMENTS_PATH } from "../../utils/health/routes";
import { COPY } from "../../utils/health/copy";
import { fmtAmount, scheduleLabel } from "../../utils/health/supplements";
import { addDays, dayName, missedDoses, supplementRows, trackerSummary, windowDays } from "../../utils/health/supplementTracker";

const MANY = 4; // from this many supplements the card lists only today's doses and a "Log a dose" button opens the rest in a sheet

const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** One supplement: name, dose and schedule, and a big button to log a dose any time (tap again to undo). */
function DoseRow({ row, date, onTick, missedDate }) {
  const { supp, name, taken: takenToday, at, cover } = row;
  const taken = takenToday || Boolean(cover);
  const [confirming, setConfirming] = useState(false);
  const when = cover ? `${cover.day} ${shortDate(cover.date)}` : missedDate ? `${dayName(missedDate)} ${shortDate(missedDate)}` : "today";
  const logDate = missedDate || date;
  const span = windowDays(supp.schedule, logDate);
  const explain = `${name} will be recorded as taken ${missedDate ? `on ${when}, the day it was due` : "today"}.${span > 1 ? ` One dose covers ${span} days, until ${shortDate(addDays(logDate, span - 1))}, so you will not be asked again before then.` : ""}`;
  // With a missed scheduled dose outstanding, "I had it" logs it on that day, so the record and the week circles stay right.
  const run = () => (cover ? onTick(supp, cover.date, false) : !taken && missedDate ? onTick(supp, missedDate, true) : onTick(supp, date, !taken));
  return (
    <li className="flex items-center gap-2 rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-medium">{name}</span>
        <span className="block text-xs text-gray-600 dark:text-gray-300">{fmtAmount(supp.dose.amount)} {supp.dose.unit} · {scheduleLabel(supp.schedule)}{supp.time ? ` · ${supp.time}` : ""}</span>
      </span>
      <button type="button" onClick={() => setConfirming(true)} aria-pressed={taken} aria-label={`${name}: ${taken ? "taken, tap to undo" : "mark as taken"}`}
        className={`flex min-h-14 min-w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3 text-xs font-semibold active:scale-95 ${taken ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-rose-500 text-white"}`}>
        <span className="flex items-center gap-1"><Check size={16} aria-hidden /> {taken ? COPY.tracker.taken : COPY.tracker.takeNow}</span>
        {cover ? <span className="font-normal">{cover.day} {shortDate(cover.date)}</span> : taken && at && <span className="font-normal tabular-nums">{at}</span>}
      </button>
      {confirming && (
        <Dialog open onOpenChange={(o) => !o && setConfirming(false)}>
          <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="w-full max-w-sm gap-3 p-4">
            <DialogHeader><DialogTitle className="text-left text-lg">{taken ? COPY.tracker.undoTitle : COPY.tracker.logTitle}</DialogTitle></DialogHeader>
            <p className="text-sm text-gray-700 dark:text-gray-200">{taken ? `${name}: you logged this dose for ${when}. Remove it?` : explain}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="min-h-11 flex-1 rounded-2xl bg-gray-100 text-sm font-semibold dark:bg-gray-800">{taken ? COPY.tracker.keep : COPY.tracker.cancel}</button>
              <button type="button" onClick={() => { setConfirming(false); run(); }} className="min-h-11 flex-1 rounded-2xl bg-rose-500 text-sm font-semibold text-white">{taken ? COPY.tracker.undo : COPY.tracker.confirmLog}</button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </li>
  );
}

/** "Log a dose": every supplement in a bottom sheet, for when there are many. */
function LogSheet({ rows, date, onTick, onClose, missedBy }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[85dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader><DialogTitle className="text-left text-lg">{COPY.tracker.log}</DialogTitle></DialogHeader>
        <ul className="space-y-1.5">{rows.map((r) => <DoseRow key={r.supp.id} row={r} date={date} onTick={onTick} missedDate={missedBy[r.supp.id]} />)}</ul>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The Supplements card on Nutrition, right under Vitamins & minerals: collapsed by default with a one-line summary. Every supplement is a row with a
 * big "I had it" button, so a dose can be logged any time (an off-schedule dose is recorded with its time and marked unscheduled). Adding, editing and
 * deleting a supplement happen only on the Food page ("Edit" goes there); "History" lists every dose. A record only: it never suggests a dose.
 */
export default function SupplementTracker({ supps, date, onTick }) {
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(false);
  const rows = supplementRows(supps, date);
  const many = rows.length >= MANY;
  const shown = many ? rows.filter((r) => r.due || r.taken) : rows;
  const missed = missedDoses(supps, date);
  const missedBy = Object.fromEntries(missed.map((m) => [m.supp.id, m.date]));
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
              {shown.length > 0 && <ul className="space-y-1.5">{shown.map((r) => <DoseRow key={r.supp.id} row={r} date={date} onTick={onTick} missedDate={missedBy[r.supp.id]} />)}</ul>}
              {many && <button type="button" onClick={() => setLogging(true)} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-white text-sm font-semibold text-rose-600 dark:bg-gray-900/60 dark:text-rose-300"><Plus size={14} aria-hidden /> {COPY.tracker.log}</button>}
            </>
          )}
        </div>
      )}
      {logging && <LogSheet rows={rows} date={date} onTick={onTick} missedBy={missedBy} onClose={() => setLogging(false)} />}
    </section>
  );
}
