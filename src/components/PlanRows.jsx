import { Check, Plus } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"
import { planTarget, doneSets } from "../utils/planDisplay"

/**
 * Planned exercises, one slim row each: target, sets done, and + Set (the next planned set in one tap).
 * Tap the name to open the sheet instead.   exercises: plan exercises   cards: the day's logged cards
 */
export default function PlanRows({ exercises, cards, onQuickSet, onOpen }) {
  return (
    <ul className="divide-y divide-orange-100 dark:divide-orange-900/40">
      {exercises.map((ex) => {
        const done = doneSets(ex, cards)
        const complete = done >= ex.sets
        return (
          <li key={ex.id} className="flex items-center gap-2 py-1.5">
            <button type="button" onClick={() => onOpen(ex, done)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <ExerciseIcon id={ex.id} category={ex.part} size={34} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold leading-tight">{ex.name}</span>
                <span className="block truncate text-[11px] leading-snug text-gray-500 dark:text-gray-400">{planTarget(ex)}</span>
              </span>
            </button>
            <span className={`w-9 shrink-0 text-center text-xs font-semibold tabular-nums ${complete ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500 dark:text-gray-400"}`}>
              {complete ? <Check size={15} className="mx-auto" aria-label="Done" /> : `${done}/${ex.sets}`}
            </span>
            <button type="button" onClick={() => onQuickSet(ex, done)} aria-label={`Add set to ${ex.name}`}
              className={`flex h-10 min-w-[4.25rem] shrink-0 items-center justify-center gap-1 rounded-full px-3 text-sm font-semibold active:scale-95 ${complete ? "bg-white text-orange-700 ring-1 ring-orange-200 dark:bg-gray-800 dark:text-orange-300 dark:ring-orange-900" : "bg-orange-500 text-white"}`}>
              <Plus size={15} /> Set
            </button>
          </li>
        )
      })}
    </ul>
  )
}
