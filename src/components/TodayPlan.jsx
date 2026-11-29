import { Link } from "react-router-dom"
import ListCard, { ListRow } from "./ListCard"
import PlanRows from "./PlanRows"

/** Today's planned workout, laid out like the meals on Track. Tap an exercise to log it.   session: a plan session   cards: the day's logged cards */
export default function TodayPlan({ session, cards, onOpen }) {
  return (
    <ListCard aria-label="Today's plan">
      <ListRow first className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate font-semibold">Today · {session.name}</h2>
        <Link to="/profile" className="shrink-0 text-sm font-medium text-blue-600 dark:text-blue-400">Edit plan</Link>
      </ListRow>
      <PlanRows exercises={session.exercises} cards={cards} onOpen={onOpen} first={false} />
    </ListCard>
  )
}
