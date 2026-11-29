import { useMemo, useState } from "react"
import { Trophy } from "lucide-react"
import { weekSeries, weeklySeries, changeVsLast, exerciseSummaries, parseDate } from "../utils/workoutStats"
import { categoryLabel } from "../utils/exercises"
import { PARTS, PART_LABEL } from "../utils/gymPlan"
import ExerciseIcon from "./ExerciseIcon"

const H = 110
const METRICS = [
  { key: "volume", label: "Volume", unit: "kg" },
  { key: "reps", label: "Reps", unit: "reps" },
  { key: "sets", label: "Sets", unit: "sets" },
  { key: "burned", label: "Calories", unit: "kcal" },
]

const PART_CHIPS = [{ key: "all", label: "All" }, ...PARTS.map((p) => ({ key: p, label: PART_LABEL[p] }))]
const chip = (on) => `shrink-0 rounded-full px-3 py-1 text-xs font-medium ${on ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900" : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`

/**
 * One measure over time, for everything or one body part. "Week": the last 7 days (tap a day to open it).
 * "8 weeks": weekly totals, to see whether each week is bigger than the one before: progression.
 *   part: "all" | "chest" | ...   onPart(part)
 */
export function WorkoutWeekChart({ entries, selectedDate, onSelectDate, part = "all", onPart }) {
  const [metric, setMetric] = useState("volume")
  const [range, setRange] = useState("week") // "week" | "weeks"
  const mine = useMemo(() => (part === "all" ? entries : entries.filter((e) => e.category === part)), [entries, part])
  const daily = useMemo(() => weekSeries(mine), [mine])
  const weekly = useMemo(() => weeklySeries(mine), [mine])
  const m = METRICS.find((x) => x.key === metric)
  const bars = range === "week" ? daily : weekly
  const values = bars.map((d) => d[metric])
  const total = values.reduce((a, b) => a + b, 0)
  const top = Math.max(...values, 1)
  const { now, last, change } = changeVsLast(weekly.map((w) => w[metric]))
  const label = part === "all" ? "" : `${PART_LABEL[part]} `
  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">{range === "week" ? "This week" : "Last 8 weeks"}{part === "all" ? "" : ` · ${PART_LABEL[part]}`}</h2>
        <span className="text-xs text-gray-500 dark:text-gray-400">{total.toLocaleString()} {m.unit}</span>
      </div>
      <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300">
        {label}{m.label.toLowerCase()} this week: <b>{now.toLocaleString()} {m.unit}</b>
        {change !== null
          ? <> · <b className={change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>{change > 0 ? "+" : ""}{change}%</b> vs last week ({last.toLocaleString()})</>
          : last === 0 && now > 0 ? " · nothing logged last week" : ""}
      </p>

      <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1" role="group" aria-label="Body part">
        {PART_CHIPS.map((c) => <button key={c.key} type="button" onClick={() => onPart?.(c.key)} aria-pressed={part === c.key} className={chip(part === c.key)}>{c.label}</button>)}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {METRICS.map((x) => <button key={x.key} type="button" onClick={() => setMetric(x.key)} aria-pressed={metric === x.key} className={chip(metric === x.key)}>{x.label}</button>)}
                {[["week", "Week"], ["weeks", "8 weeks"]].map(([k, l]) => <button key={k} type="button" onClick={() => setRange(k)} aria-pressed={range === k} className={chip(range === k)}>{l}</button>)}
      </div>

      <div className="relative mt-4" style={{ height: H + 22 }}>
        <div className="absolute inset-x-0 top-0 flex items-end justify-between gap-1.5" style={{ height: H }}>
          {bars.map((d, i) => {
            const key = d.date ?? d.start
            const current = range === "week" ? d.date === selectedDate : i === bars.length - 1
            const text = range === "week" ? d.date : `week of ${d.start}`
            return (
              <button key={key} type="button" disabled={range !== "week"} onClick={() => onSelectDate(d.date)} aria-label={`${text}: ${values[i]} ${m.unit}`} className="flex h-full flex-1 flex-col justify-end">
                <span className={`block w-full rounded-t-lg bg-orange-500 transition-all ${current ? "opacity-100" : "opacity-40"}`}
                  style={{ height: values[i] ? Math.max(4, (values[i] / top) * H) : 2 }} />
              </button>
            )
          })}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1.5">
          {bars.map((d, i) => {
            const current = range === "week" ? d.date === selectedDate : i === bars.length - 1
            return (
              <span key={d.date ?? d.start} className={`min-w-0 flex-1 whitespace-nowrap text-center ${range === "week" ? "text-[11px]" : "text-[9px] tracking-tight"} ${current ? "font-semibold text-gray-900 dark:text-white" : "text-gray-500"}`}>
                {range === "week"
                  ? parseDate(d.date).toLocaleDateString(undefined, { weekday: "narrow" })
                  : parseDate(d.start).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
              </span>
            )
          })}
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
export function ExerciseProgress({ entries, part = "all" }) {
  const [all, setAll] = useState(false)
  const list = useMemo(() => exerciseSummaries(part === "all" ? entries : entries.filter((e) => e.category === part)), [entries, part])
  if (!list.length) return part === "all" ? null : (
    <section className="rounded-3xl border border-gray-200 bg-white p-4 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
      <h2 className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white"><Trophy size={17} className="text-amber-500" /> Your {PART_LABEL[part].toLowerCase()} lifts</h2>
      <p className="mt-1">No weighted {PART_LABEL[part].toLowerCase()} sets logged yet.</p>
    </section>
  )
  const shown = all ? list : list.slice(0, 5)
  return (
    <section className="rounded-3xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <h2 className="flex items-center gap-2 font-semibold"><Trophy size={17} className="text-amber-500" /> {part === "all" ? "Your lifts" : `Your ${PART_LABEL[part].toLowerCase()} lifts`}</h2>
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
