import { Link } from "react-router-dom"
import ListCard, { ListRow } from "./ListCard"
import PlanRows from "./PlanRows"
import { doneSets } from "../utils/planDisplay"

/**
 * Today's planned workout, laid out like the meals on Track: the exercises with a quiet + Set on each,
 * sets done of planned, and a link to edit the plan.   session: a plan session   cards: the day's logged cards
 */
export default function TodayPlan({ session, cards, onQuickSet, onOpen }) {
  const planned = session.exercises.reduce((t, e) => t + e.sets, 0)
  const done = session.exercises.reduce((t, e) => t + Math.min(doneSets(e, cards), e.sets), 0)
  return (
    <ListCard aria-label="Today's plan">
      <ListRow first className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate font-semibold">Today · {session.name}</h2>
        <span className="flex shrink-0 items-center gap-3">
          <span className="text-sm tabular-nums text-gray-500 dark:text-gray-400">{done}/{planned} sets</span>
          <Link to="/profile" className="text-sm font-medium text-blue-600 dark:text-blue-400">Edit plan</Link>
        </span>
      </ListRow>
      <PlanRows exercises={session.exercises} cards={cards} onQuickSet={onQuickSet} onOpen={onOpen} first={false} />
    </ListCard>
  )
}
