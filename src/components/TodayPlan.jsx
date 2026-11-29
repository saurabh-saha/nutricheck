import { Link } from "react-router-dom"
import PlanRows from "./PlanRows"
import { doneSets } from "../utils/planDisplay"

/**
 * Today's planned workout: the exercises with + Set on each, sets done of planned, and a link to edit the plan.
 *   session: a plan session   cards: the day's logged cards
 */
export default function TodayPlan({ session, cards, onQuickSet, onOpen }) {
  const planned = session.exercises.reduce((t, e) => t + e.sets, 0)
  const done = session.exercises.reduce((t, e) => t + Math.min(doneSets(e, cards), e.sets), 0)
  return (
    <section aria-label="Today's plan" className="rounded-2xl border border-orange-200 bg-orange-50/60 p-3 dark:border-orange-900/50 dark:bg-orange-900/10">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="min-w-0 truncate text-sm font-bold">Today · {session.name}</h2>
        <span className="flex shrink-0 items-center gap-3">
          <span className="text-xs tabular-nums text-gray-600 dark:text-gray-300">{done}/{planned} sets</span>
          <Link to="/profile" className="text-xs font-medium text-blue-600 dark:text-blue-400">Edit plan</Link>
        </span>
      </div>
      <div className="mt-1.5"><PlanRows exercises={session.exercises} cards={cards} onQuickSet={onQuickSet} onOpen={onOpen} /></div>
    </section>
  )
}
