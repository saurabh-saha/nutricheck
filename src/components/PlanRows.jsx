import { Check } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"
import AddButton from "./AddButton"
import { ListRow } from "./ListCard"
import { planTarget, doneSets } from "../utils/planDisplay"

/**
 * Planned exercises as rows, the way meals are on Track: icon, name and target, sets done, and a quiet + Set
 * (the next planned set in one tap). Tap the name to open the sheet instead.
 *   exercises: plan exercises   cards: the day's logged cards   first: no divider above the first row
 */
export default function PlanRows({ exercises, cards, onQuickSet, onOpen, first = true }) {
  return exercises.map((ex, i) => {
    const done = doneSets(ex, cards)
    const complete = done >= ex.sets
    return (
      <ListRow key={ex.id} first={first && i === 0} className="flex items-center gap-2">
        <button type="button" onClick={() => onOpen(ex, done)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <ExerciseIcon id={ex.id} category={ex.part} size={26} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-tight">{ex.name}</span>
            <span className="block truncate text-xs leading-snug text-gray-500 dark:text-gray-400">{planTarget(ex)}</span>
          </span>
        </button>
        <span className={`w-9 shrink-0 text-center text-xs font-semibold tabular-nums ${complete ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500 dark:text-gray-400"}`}>
          {complete ? <Check size={15} className="mx-auto" aria-label="Done" /> : `${done}/${ex.sets}`}
        </span>
        <AddButton label="Set" ariaLabel={`Add set to ${ex.name}`} onClick={() => onQuickSet(ex, done)} />
      </ListRow>
    )
  })
}
