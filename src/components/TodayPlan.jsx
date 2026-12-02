import ListCard from "./ListCard"
import PlanRows from "./PlanRows"

/** Today's planned exercises, laid out like the meals on Track. Tap one to log it.   session: a plan session   cards: the day's logged cards */
export default function TodayPlan({ session, cards, onOpen, onHowTo, preview }) {
  return (
    <ListCard aria-label="Today's plan">
      <PlanRows exercises={session.exercises} cards={cards} onOpen={onOpen} onHowTo={onHowTo} preview={preview} />
    </ListCard>
  )
}
