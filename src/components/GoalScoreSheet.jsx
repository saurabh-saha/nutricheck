import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { scoreBreakdown, outOf10Text } from "../utils/goalTracker";
import GoalScoreRow from "./GoalScoreRow";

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
        <p className="-mt-1 text-xs text-gray-500 dark:text-gray-400" data-testid="score-window">We look at your last 7 days. On track needs at least 5 days, almost needs 4.</p>
        <p id="score-rule" className="text-sm text-gray-700 dark:text-gray-200">Each goal on track counts 1, almost counts half, the rest (including goals not started yet) count 0. Score = points divided by goals, times 10.</p>
        {last?.enough && b.total > 0 && (
          <p className="text-sm text-gray-700 dark:text-gray-200" data-testid="score-last-week">Last week you scored {last.out10} (average of {last.days} {last.days === 1 ? "day" : "days"}). This week you are at {outOf10Text(b.points, b.total)}.</p>
        )}
        <ul className="space-y-1.5" aria-label="Points for each goal" data-testid="score-rows">
          {b.rows.map((r) => <GoalScoreRow key={r.id} area={r.area} label={r.label} state={r.state} points={r.points} reason={r.reason} action={r.action} count={r.count} full={r.full} />)}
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
