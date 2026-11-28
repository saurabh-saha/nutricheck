import { useMemo } from "react"
import { Flame } from "lucide-react"
import { formatDate, getTodayDate } from "../utils/nutritionTracker"
import { totalBurned, describeAmount, exerciseById } from "../utils/exercises"

const H = 110
const DAYS_SHOWN = 14

const dayName = (date) => {
  const today = getTodayDate()
  const y = new Date(); y.setDate(y.getDate() - 1)
  if (date === today) return "Today"
  if (date === formatDate(y)) return "Yesterday"
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })
}

/** Last 7 days of calories burned (tap a day to open it), then day by day what was done. */
export default function WorkoutWeek({ exercises, selectedDate, onSelectDate }) {
  const week = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i))
      const date = formatDate(d)
      return { date, burned: Math.round(totalBurned(exercises.filter((e) => e.date === date))) }
    })
  }, [exercises])
  const top = Math.max(...week.map((d) => d.burned), 1)
  const total = week.reduce((t, d) => t + d.burned, 0)
  const active = week.filter((d) => d.burned > 0).length

  // Days with exercise, newest first, only the recent ones.
  const days = useMemo(() => {
    const by = {}
    exercises.forEach((e) => { (by[e.date] ||= []).push(e) })
    return Object.keys(by).sort().reverse().slice(0, DAYS_SHOWN).map((date) => ({ date, items: by[date], burned: Math.round(totalBurned(by[date])) }))
  }, [exercises])

  return (
    <>
      <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">This week</h2>
          <span className="text-xs text-gray-500 dark:text-gray-400">{total.toLocaleString()} kcal burned · {active} active {active === 1 ? "day" : "days"}</span>
        </div>
        <div className="relative mt-4" style={{ height: H + 22 }}>
          <div className="absolute inset-x-0 top-0 flex items-end justify-between gap-2" style={{ height: H }}>
            {week.map((d) => (
              <button key={d.date} type="button" onClick={() => onSelectDate(d.date)} aria-label={`${d.date}: ${d.burned} kcal burned`}
                className="flex h-full flex-1 flex-col justify-end">
                <span className={`block w-full rounded-t-lg bg-orange-500 transition-all ${d.date === selectedDate ? "opacity-100" : "opacity-40"}`}
                  style={{ height: d.burned ? Math.max(4, (d.burned / top) * H) : 2 }} />
              </button>
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex justify-between gap-2">
            {week.map((d) => (
              <span key={d.date} className={`flex-1 text-center text-[11px] ${d.date === selectedDate ? "font-semibold text-gray-900 dark:text-white" : "text-gray-500"}`}>
                {new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "narrow" })}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
        <h2 className="font-semibold">Day by day</h2>
        {days.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Your workouts will show up here, one day at a time.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {days.map((d) => (
              <li key={d.date}>
                <button type="button" onClick={() => { onSelectDate(d.date); window.scrollTo({ top: 0, behavior: "smooth" }) }}
                  className={`w-full rounded-2xl px-3 py-2.5 text-left active:bg-gray-50 dark:active:bg-gray-700 ${d.date === selectedDate ? "bg-orange-50 dark:bg-orange-900/20" : ""}`}>
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{dayName(d.date)}</span>
                    <span className="flex items-center gap-1 text-sm font-semibold text-orange-600 dark:text-orange-300"><Flame size={13} /> {d.burned} kcal</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                    {d.items.map((e) => `${e.name.replace(/ \(.*\)$/, "")} ${describeAmount(exerciseById(e.exerciseId) ?? { kind: e.kind }, e.amount)}`).join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
