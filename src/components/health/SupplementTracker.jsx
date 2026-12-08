import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Check, Plus } from "lucide-react";
import { FOOD_PATH } from "../../utils/health/routes";
import { COPY } from "../../utils/health/copy";
import { fmtAmount, scheduleLabel } from "../../utils/health/supplements";
import { adherenceDots, dotsLabel, dueToday, laterThisWeek, missedDoses, trackerSummary } from "../../utils/health/supplementTracker";

const DOT = {
  done: "bg-emerald-500",
  missed: "border-2 border-amber-500 bg-transparent",
  pending: "border-2 border-gray-400 bg-transparent dark:border-gray-500",
  notDue: "bg-gray-300 dark:bg-gray-600 scale-50",
  before: "bg-transparent",
};

/** Seven small dots, oldest first, ending today. No judgement words; the label is for screen readers. */
export function AdherenceDots({ supp, date }) {
  const dots = adherenceDots(supp, date);
  return (
    <span className="flex items-center gap-1" role="img" aria-label={dotsLabel(dots)}>
      {dots.map((d) => <span key={d.date} className={`h-2.5 w-2.5 rounded-full ${DOT[d.state]}`} />)}
    </span>
  );
}

/**
 * The Supplements tracker card on Nutrition, right under Vitamins & minerals: collapsed by default with a one-line summary. Today's scheduled
 * doses with a big "taken" button (and the time it was ticked), what is due later this week, a gentle note for a missed weekly dose, and seven
 * dots per supplement. A record only: it never suggests a dose or how to catch up.
 */
export default function SupplementTracker({ supps, date, onTick, onAdd }) {
  const [open, setOpen] = useState(false);
  const today = dueToday(supps, date), later = laterThisWeek(supps, date), missed = missedDoses(supps, date);
  return (
    <section className="rounded-2xl bg-gray-50 dark:bg-gray-800/70" aria-label={COPY.tracker.title}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left">
        <span className="min-w-0"><span className="block text-sm font-semibold">{COPY.tracker.title}</span><span className="block truncate text-xs text-gray-500 dark:text-gray-400">{trackerSummary(supps, date)}</span></span>
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          {supps.length > 0 && today.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-300">{COPY.tracker.nothing}</p>}
          <ul className="space-y-1.5">
            {today.map(({ supp, taken, at }) => (
              <li key={supp.id} className="flex items-center gap-2 rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium">{supp.name}</span>
                  <span className="block text-xs text-gray-600 dark:text-gray-300">{fmtAmount(supp.dose.amount)} {supp.dose.unit} · {scheduleLabel(supp.schedule)}</span>
                  <span className="mt-1 block"><AdherenceDots supp={supp} date={date} /></span>
                </span>
                <button type="button" onClick={() => onTick(supp, date, !taken)} aria-pressed={taken} aria-label={`${supp.name}: ${taken ? "taken, tap to undo" : "mark taken"}`}
                  className={`flex min-h-14 min-w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-3 text-xs font-semibold active:scale-95 ${taken ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-rose-500 text-white"}`}>
                  <span className="flex items-center gap-1"><Check size={16} aria-hidden /> {taken ? COPY.tracker.taken : COPY.tracker.mark}</span>
                  {taken && at && <span className="font-normal tabular-nums">{at}</span>}
                </button>
              </li>
            ))}
          </ul>
          {later.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{COPY.tracker.later}</p>
              <ul className="mt-0.5 space-y-0.5 text-sm">{later.map((l) => <li key={l.supp.id} className="break-words">{l.line}</li>)}</ul>
            </div>
          )}
          {missed.length > 0 && (
            <div className="rounded-2xl bg-amber-50 p-2.5 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
              <ul>{missed.map((m) => <li key={m.supp.id} className="break-words">{m.line}</li>)}</ul>
              <p className="text-xs">{COPY.tracker.missedNote}</p>
            </div>
          )}
          {supps.some((s) => !today.some((t) => t.supp.id === s.id)) && (
            <ul className="space-y-1">
              {supps.filter((s) => !today.some((t) => t.supp.id === s.id)).map((s) => <li key={s.id} className="flex items-center justify-between gap-2 text-xs text-gray-600 dark:text-gray-300"><span className="min-w-0 truncate">{s.name}</span><AdherenceDots supp={s} date={date} /></li>)}
            </ul>
          )}
          {supps.length > 0 && <p className="text-[11px] text-gray-500 dark:text-gray-400">{COPY.tracker.legend}</p>}
          <div className="flex items-center justify-between">
            <button type="button" onClick={onAdd} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Plus size={14} aria-hidden /> {COPY.tracker.add}</button>
            <Link to={FOOD_PATH} className="flex min-h-11 items-center text-sm font-semibold text-blue-600 dark:text-blue-400">{COPY.tracker.manage}</Link>
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.supplements.note}</p>
        </div>
      )}
    </section>
  );
}
