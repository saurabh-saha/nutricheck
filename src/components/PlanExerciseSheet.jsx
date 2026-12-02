import { useRef, useState } from "react"
import { CircleHelp, RotateCcw, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import ExerciseIcon from "./ExerciseIcon"
import SetsEditor from "./SetsEditor"
import { categoryLabel, exerciseById } from "../utils/exercises"

/**
 * One planned exercise, opened from a row of the plan: change its sets, reps and weights, or take it out of the plan.
 *   exercise: { id, sets: [{ reps, kg }] } in the stored plan form   onSets(sets)   onRemove()
 *   original: the same exercise's sets as the generated plan had them (null if it isn't in it); Reset puts these back
 */
export default function PlanExerciseSheet({ open, onOpenChange, exercise: current, day: currentDay, original, onSets, onRemove, onHowTo }) {
  // Keep showing the last exercise while the sheet slides closed, so it doesn't empty out on the way down.
  const kept = useRef({})
  const [confirming, setConfirming] = useState(false) // asking before the exercise leaves the plan
  if (current) kept.current = { exercise: current, day: currentDay }
  const { exercise, day } = kept.current
  const ex = exercise ? exerciseById(exercise.id) : null
  const edited = Boolean(original && current && JSON.stringify(original.map((x) => [x.reps, x.kg || 0])) !== JSON.stringify(current.sets.map((x) => [x.reps, x.kg || 0])))
  return (
    <Dialog open={open && Boolean(current)} onOpenChange={(o) => { if (!o) setConfirming(false); onOpenChange(o) }}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden grid-cols-[minmax(0,1fr)] gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="sr-only">{ex?.name ?? "Exercise"}</DialogTitle>
          <div className="flex items-center gap-3 pr-9">
            <ExerciseIcon id={exercise?.id} category={ex?.category} size={48} />
            <div className="min-w-0">
              <p className="truncate text-xl font-bold text-gray-900 dark:text-white">{ex?.name ?? exercise?.id}</p>
              <p className="text-sm text-gray-500">{ex ? categoryLabel(ex.category) : ""}{day ? ` · ${day}` : ""}</p>
              {onHowTo && ex && (
                <button type="button" onClick={() => onHowTo({ id: ex.id, name: ex.name, part: ex.category })}
                  className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-300"><CircleHelp size={13} /> How to do it</button>
              )}
            </div>
          </div>
        </DialogHeader>
        {exercise && <SetsEditor sets={exercise.sets} onChange={onSets} max={8} />}
        <p className="text-xs text-gray-500 dark:text-gray-400">Changes are part of your plan. Tap Save plan at the bottom of the page to keep them.</p>
        {confirming ? (
          <div role="alertdialog" aria-label={`Remove ${ex?.name ?? "this exercise"} from your plan?`} className="space-y-2 rounded-2xl bg-red-50 p-3 dark:bg-red-900/20">
            <p className="text-sm font-semibold text-red-900 dark:text-red-100">Remove {ex?.name ?? "this exercise"} from {day || "this day"}?</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)}
                className="flex-1 rounded-xl bg-white py-2.5 text-sm font-semibold text-gray-700 active:scale-[0.98] dark:bg-gray-800 dark:text-gray-200">Keep it</button>
              <button type="button" onClick={() => { setConfirming(false); onRemove(); onOpenChange(false) }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white active:scale-[0.98]"><Trash2 size={15} /> Yes, remove</button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirming(true)}
              className="flex items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-sm font-semibold text-red-600 active:scale-[0.98] dark:text-red-400"><Trash2 size={16} /> Remove</button>
            {edited && (
              <button type="button" onClick={() => onSets(original)}
                className="flex items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-sm font-semibold text-gray-600 active:scale-[0.98] dark:text-gray-300"><RotateCcw size={15} /> Reset</button>
            )}
            <button type="button" onClick={() => onOpenChange(false)}
              className="flex-1 rounded-2xl bg-blue-600 py-3 text-base font-semibold text-white active:scale-[0.98]">Done</button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
