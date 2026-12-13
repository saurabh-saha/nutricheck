import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { scoreBreakdown, STATE_LABEL, outOf10Text } from "../utils/goalTracker";
import { areaLook } from "../utils/goalLook";

const CHIP = {
  onTrack: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  done: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  almost: "bg-yellow-50 text-yellow-800 ring-1 ring-inset ring-yellow-300 dark:bg-yellow-500/10 dark:text-yellow-200 dark:ring-yellow-500/40",
  slipping: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  notStarted: "bg-gray-100 text-gray-600 dark:bg-gray-700/60 dark:text-gray-300",
  waiting: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
};
const pts = (n) => String(n);

/**
 * The personal "why this score" sheet (F-744), opened by the info button on the goal summary card: the rule in one line, every goal with its state and points (slipping first, the same evidence line on every row, no links), and the one change that would raise the score most. Radix Dialog: Esc, tap outside, focus trap, close X.
 */
export default function GoalScoreSheet({ goals, last = null, onClose }) {
  const b = scoreBreakdown(goals);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-describedby="score-rule" data-testid="score-sheet"
        className="mobile-sheet flex max-h-[85dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%]">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Your score: {b.total > 0 ? `${outOf10Text(b.points, b.total)} out of 10` : "not started yet"}</DialogTitle>
        </DialogHeader>
        <p id="score-rule" className="text-sm text-gray-700 dark:text-gray-200">Each goal on track counts 1, almost counts half, the rest (including goals not started yet) count 0. Score = points divided by goals, times 10.</p>
        {last?.enough && b.total > 0 && (
          <p className="text-sm text-gray-700 dark:text-gray-200" data-testid="score-last-week">Last week you scored {last.out10} (average of {last.days} {last.days === 1 ? "day" : "days"}{last.estimated ? ", some estimated" : ""}). This week you are at {outOf10Text(b.points, b.total)}.</p>
        )}
        <ul className="space-y-1.5" aria-label="Points for each goal" data-testid="score-rows">
          {b.rows.map((r) => {
            const Icon = areaLook(r.area).icon, look = areaLook(r.area);
            return (
              <li key={r.id} data-state={r.state} className="rounded-2xl bg-gray-50 p-2.5 dark:bg-gray-800/70" data-testid="score-row">
                <div className="flex items-center gap-2">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${look.tint}`} aria-hidden><Icon size={15} className={look.tone} /></span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.label}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${CHIP[r.state]}`}>{STATE_LABEL[r.state]}</span>
                  <span className="w-9 shrink-0 text-right text-sm font-bold tabular-nums" aria-label={`${pts(r.points)} ${r.points === 1 ? "point" : "points"}`}>{pts(r.points)}</span>
                </div>
                {r.reason && <p className="mt-1 pl-9 text-xs text-gray-600 dark:text-gray-300" data-testid="score-evidence">{r.reason}</p>}
              </li>
            );
          })}
        </ul>
        {b.tip && (
          <p className="rounded-2xl bg-blue-50 p-3 text-sm font-medium text-blue-900 dark:bg-blue-500/15 dark:text-blue-100" data-testid="score-tip">
            {b.tip.from === "notStarted" ? (b.tip.id === "water" ? "Log water today to start it" : `Log ${b.tip.label.toLowerCase()} today to start it`) : b.tip.from === "slipping" ? `Bringing ${b.tip.label} up to almost` : `Getting ${b.tip.label} on track`} and your score goes up by {b.tip.gain}.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
