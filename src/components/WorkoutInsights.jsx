import { useMemo, useState } from "react"
import { Trophy } from "lucide-react"
import { weekSeries, exerciseSummaries, parseDate } from "../utils/workoutStats"
import { categoryLabel } from "../utils/exercises"
import ExerciseIcon from "./ExerciseIcon"

const H = 110
const METRICS = [
  { key: "volume", label: "Volume", unit: "kg" },
  { key: "reps", label: "Reps", unit: "reps" },
  { key: "sets", label: "Sets", unit: "sets" },
  { key: "burned", label: "Calories", unit: "kcal" },
]

/** Last 7 days for one measure. Tap a day to open it. */
export function WorkoutWeekChart({ entries, selectedDate, onSelectDate }) {
  const [metric, setMetric] = useState("volume")
  const week = useMemo(() => weekSeries(entries), [entries])
  const m = METRICS.find((x) => x.key === metric)
  const values = week.map((d) => d[metric])
  const total = values.reduce((a, b) => a + b, 0)
  const top = Math.max(...values, 1)
  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">This week</h2>
        <span className="text-xs text-gray-500 dark:text-gray-400">{total.toLocaleString()} {m.unit}</span>
      </div>
      <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">
        {METRICS.map((x) => (
          <button key={x.key} type="button" onClick={() => setMetric(x.key)} aria-pressed={metric === x.key}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${metric === x.key ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900" : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>{x.label}</button>
        ))}
      </div>
      <div className="relative mt-4" style={{ height: H + 22 }}>
        <div className="absolute inset-x-0 top-0 flex items-end justify-between gap-2" style={{ height: H }}>
          {week.map((d, i) => (
            <button key={d.date} type="button" onClick={() => onSelectDate(d.date)} aria-label={`${d.date}: ${values[i]} ${m.unit}`} className="flex h-full flex-1 flex-col justify-end">
              <span className={`block w-full rounded-t-lg bg-orange-500 transition-all ${d.date === selectedDate ? "opacity-100" : "opacity-40"}`}
                style={{ height: values[i] ? Math.max(4, (values[i] / top) * H) : 2 }} />
            </button>
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-between gap-2">
          {week.map((d) => (
            <span key={d.date} className={`flex-1 text-center text-[11px] ${d.date === selectedDate ? "font-semibold text-gray-900 dark:text-white" : "text-gray-500"}`}>
              {parseDate(d.date).toLocaleDateString(undefined, { weekday: "narrow" })}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

const trend = (history) => {
  const pts = history.map((h) => h.e1rm).filter(Boolean)
  if (pts.length < 2) return null
  const w = 72, h = 24, lo = Math.min(...pts), hi = Math.max(...pts)
  const xy = pts.map((v, i) => `${(i / (pts.length - 1)) * w},${hi === lo ? h / 2 : h - ((v - lo) / (hi - lo)) * (h - 4) - 2}`).join(" ")
  return { xy, w, h, change: Math.round(pts[pts.length - 1] - pts[0]) }
}

/** Per exercise: heaviest, best set, estimated 1RM and how it has moved. */
export function ExerciseProgress({ entries }) {
  const [all, setAll] = useState(false)
  const list = useMemo(() => exerciseSummaries(entries), [entries])
  if (!list.length) return null
  const shown = all ? list : list.slice(0, 5)
  return (
    <section className="rounded-3xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <h2 className="flex items-center gap-2 font-semibold"><Trophy size={17} className="text-amber-500" /> Your lifts</h2>
      <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-700">
        {shown.map((s) => {
          const t = trend(s.history)
          return (
            <li key={s.exerciseId} className="flex items-center gap-3 py-2.5">
              <ExerciseIcon id={s.exerciseId} category={s.category} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-gray-900 dark:text-gray-100">{s.name}</span>
                <span className="block text-xs text-gray-500 dark:text-gray-400">
                  {s.heaviest > 0
                    ? <>Heaviest {s.heaviest} kg · best {s.bestSet.kg} × {s.bestSet.reps} · est. max {s.e1rm} kg</>
                    : <>Bodyweight · {categoryLabel(s.category)}</>}
                </span>
                <span className="block text-xs text-gray-400">{s.sessions} {s.sessions === 1 ? "session" : "sessions"}</span>
              </span>
              {t && (
                <span className="flex shrink-0 flex-col items-end">
                  <svg width={t.w} height={t.h} aria-hidden><polyline points={t.xy} fill="none" stroke="#f97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  <span className={`text-xs font-semibold ${t.change >= 0 ? "text-emerald-600" : "text-gray-500"}`}>{t.change > 0 ? "+" : ""}{t.change} kg</span>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {list.length > 5 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-sm font-medium text-blue-600 dark:text-blue-400">{all ? "Show fewer" : `Show all ${list.length}`}</button>
      )}
    </section>
  )
}
