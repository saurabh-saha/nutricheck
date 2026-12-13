import { Dumbbell } from "lucide-react"
import ListCard from "./ListCard"
import PlanRows from "./PlanRows"

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * Today's planned exercises, laid out like the meals on Track. Tap one to log it.
 *   session: a plan session   cards: the day's logged cards
 *   title: the workout's name ("Back & shoulders"), shown as a heading above the list with a short line of what will be done
 *   dayLabel: "Today", "Planned" or a past day ("Mon 7 Dec")   weekLabel / deload: the plan week, shown beside the counts
 */
export default function TodayPlan({ session, cards, onOpen, onHowTo, preview, title, dayLabel = "Today", weekLabel, deload }) {
  const exercises = session.exercises || []
  const sets = exercises.reduce((t, e) => t + (e.sets || 0), 0)
  const parts = [...new Set(exercises.map((e) => e.part).filter(Boolean))].map(cap)
  return (
    <section aria-label={dayLabel === "Today" ? "Today's plan" : `${dayLabel} plan`} className="space-y-2">
      {title && (
        <div className="flex items-center gap-3 px-1">
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300"><Dumbbell size={18} /></span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold">{dayLabel}: {title}</h2>
            <p className="truncate text-xs text-gray-500 dark:text-gray-400">
              {exercises.length} exercises · {sets} sets{parts.length ? ` · ${parts.join(", ")}` : ""}
              {weekLabel && <span className={deload ? "font-semibold text-emerald-700 dark:text-emerald-300" : ""}> · {weekLabel}</span>}
            </p>
          </div>
        </div>
      )}
      <ListCard aria-label={dayLabel === "Today" ? "Today's exercises" : "Planned exercises"}>
        <PlanRows exercises={exercises} cards={cards} onOpen={onOpen} onHowTo={onHowTo} preview={preview} />
      </ListCard>
    </section>
  )
}
