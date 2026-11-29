import { Check, Plus } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"
import { ListRow } from "./ListCard"
import { doneSets } from "../utils/planDisplay"

/**
 * Planned exercises as plain rows, like meals on Track: icon, name, and how many of its planned sets are done
 * ("0/4", "2/4"; green with a tick once complete). Tap one to open the add sheet with its remaining sets filled in; the small + says so.
 *   exercises: plan exercises   cards: the day's logged cards
 */
export default function PlanRows({ exercises, cards, onOpen, first = true }) {
  return exercises.map((ex, i) => {
    const done = doneSets(ex, cards)
    return (
      <ListRow key={ex.id} first={first && i === 0} flush>
        <button type="button" onClick={() => onOpen(ex, done)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left active:bg-gray-100/70 dark:active:bg-gray-700/40">
          <ExerciseIcon id={ex.id} category={ex.part} size={26} />
          <span className="min-w-0 flex-1 truncate font-semibold">{ex.name}</span>
          <span className={`flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums ${done >= ex.sets ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500 dark:text-gray-400"}`}>
            {done >= ex.sets && <Check size={14} aria-hidden />}
            <span aria-label={`${done} of ${ex.sets} sets`}>{done}/{ex.sets}</span>
          </span>
          <Plus size={18} aria-hidden className="shrink-0 text-blue-600 dark:text-blue-400" />
        </button>
      </ListRow>
    )
  })
}
