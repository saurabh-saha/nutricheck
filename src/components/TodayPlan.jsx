import { Link } from "react-router-dom"
import { Check, Plus } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"

// "30–45 kg", "12 → 6 reps": what a planned exercise asks for, in a few words.
const target = (e) => {
  const kgs = e.setsDetail.map((x) => x.kg).filter((k) => k > 0)
  const reps = e.setsDetail.map((x) => x.reps)
  const weight = e.kg === 0 ? "bodyweight" : kgs.length ? (Math.min(...kgs) === Math.max(...kgs) ? `${kgs[0]} kg` : `${Math.min(...kgs)}–${Math.max(...kgs)} kg`) : "start light"
  const repsText = reps[0] === reps[reps.length - 1] ? `${e.sets} × ${reps[0]}` : `${reps[0]}→${reps[reps.length - 1]} reps`
  return `${repsText} · ${weight}`
}

/**
 * Today's planned exercises, one slim row each: the target, sets done so far, and + Set, which logs the next
 * planned set in one tap (or opens the sheet when no weight is known yet). Tap the name to open the sheet instead.
 *   session: a plan session   cards: today's logged cards
 */
export default function TodayPlan({ session, cards, onQuickSet, onOpen }) {
  const rows = session.exercises.map((ex) => {
    const card = cards.find((c) => c.exerciseId === ex.id && c.kind === "reps")
    return { ex, done: card?.sets.length ?? 0 }
  })
  const planned = rows.reduce((t, r) => t + r.ex.sets, 0)
  const doneSets = rows.reduce((t, r) => t + Math.min(r.done, r.ex.sets), 0)
  return (
    <section aria-label="Today's plan" className="rounded-2xl border border-orange-200 bg-orange-50/60 p-3 dark:border-orange-900/50 dark:bg-orange-900/10">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="min-w-0 truncate text-sm font-bold">Today · {session.name}</h2>
        <span className="flex shrink-0 items-center gap-3">
          <span className="text-xs tabular-nums text-gray-600 dark:text-gray-300">{doneSets}/{planned} sets</span>
          <Link to="/profile" className="text-xs font-medium text-blue-600 dark:text-blue-400">Edit plan</Link>
        </span>
      </div>
      <ul className="mt-1.5 divide-y divide-orange-100 dark:divide-orange-900/40">
        {rows.map(({ ex, done }) => {
          const complete = done >= ex.sets
          return (
            <li key={ex.id} className="flex items-center gap-2 py-1.5">
              <button type="button" onClick={() => onOpen(ex, done)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <ExerciseIcon id={ex.id} category={ex.part} size={34} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold leading-tight">{ex.name}</span>
                  <span className="block truncate text-[11px] leading-snug text-gray-500 dark:text-gray-400">{target(ex)}</span>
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
    </section>
  )
}
