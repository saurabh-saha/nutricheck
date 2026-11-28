import { Flame, Minus, Plus } from "lucide-react"

const Tile = ({ label, value }) => (
  <div className="rounded-2xl bg-white p-3 text-center dark:bg-gray-900/60">
    <p className="text-xl font-bold tabular-nums">{value.toLocaleString()}</p>
    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
  </div>
)

/** The day at a glance (volume, sets, reps) and the week's workout target. */
export default function WorkoutSummary({ totals, weekDays, goal, onGoal, streak, isToday }) {
  const done = Math.min(weekDays, goal)
  return (
    <section className="space-y-4 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Volume {isToday ? "today" : "that day"}</p>
          <p className="text-4xl font-bold tabular-nums">{totals.volume.toLocaleString()} <span className="text-lg font-semibold text-gray-500">kg</span></p>
        </div>
        {totals.burned > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-800 dark:bg-orange-900/40 dark:text-orange-200">
            <Flame size={12} /> {totals.burned} kcal burned
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Sets" value={totals.sets} />
        <Tile label="Reps" value={totals.reps} />
        <Tile label="Exercises" value={totals.exercises} />
      </div>

      <div className="rounded-2xl bg-white p-3 dark:bg-gray-900/60">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">This week: {weekDays} of {goal} workouts{weekDays >= goal ? " ✅" : ""}</p>
          <span className="flex items-center gap-1.5">
            <button type="button" aria-label="Fewer workouts per week" onClick={() => onGoal(Math.max(1, goal - 1))}
              className="grid h-7 w-7 place-items-center rounded-full bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-100"><Minus size={14} /></button>
            <button type="button" aria-label="More workouts per week" onClick={() => onGoal(Math.min(7, goal + 1))}
              className="grid h-7 w-7 place-items-center rounded-full bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-100"><Plus size={14} /></button>
          </span>
        </div>
        <div className="mt-2 flex gap-1.5" aria-hidden>
          {Array.from({ length: goal }, (_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < done ? "bg-orange-500" : "bg-gray-200 dark:bg-gray-700"}`} />
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {streak > 0 ? `🔥 ${streak}-week streak of hitting your target` : `Target: ${goal} workouts a week. Any logged exercise counts as a workout day.`}
        </p>
      </div>
    </section>
  )
}
