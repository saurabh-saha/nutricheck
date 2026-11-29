import { Check, ChevronRight } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"
import { ListRow } from "./ListCard"
import { doneSets } from "../utils/planDisplay"

/**
 * Planned exercises as plain rows, like meals on Track: icon and name, nothing else. Tap one to open the add
 * sheet with its planned sets filled in. On the right only what matters: a tick once it is done, "2/4" while
 * it's under way, a small arrow otherwise.   exercises: plan exercises   cards: the day's logged cards
 */
export default function PlanRows({ exercises, cards, onOpen, first = true }) {
  return exercises.map((ex, i) => {
    const done = doneSets(ex, cards)
    return (
      <ListRow key={ex.id} first={first && i === 0} flush>
        <button type="button" onClick={() => onOpen(ex, done)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left active:bg-gray-100/70 dark:active:bg-gray-700/40">
          <ExerciseIcon id={ex.id} category={ex.part} size={26} />
          <span className="min-w-0 flex-1 truncate font-semibold">{ex.name}</span>
          {done >= ex.sets
            ? <Check size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Done" />
            : done > 0
              ? <span className="shrink-0 text-xs font-semibold tabular-nums text-gray-500 dark:text-gray-400">{done}/{ex.sets}</span>
              : <ChevronRight size={16} aria-hidden className="shrink-0 text-gray-300 dark:text-gray-600" />}
        </button>
      </ListRow>
    )
  })
}
