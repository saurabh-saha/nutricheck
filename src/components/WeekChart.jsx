import NutrientBadge from "./health/NutrientBadge"
import { useMemo, useState } from "react"
import { getHistoricalSummary } from "../utils/nutritionTracker"
import { ChevronDown } from "lucide-react"
import { MORE_GROUPS, weekSeries, rememberMetric, rememberedMetric } from "../utils/health/weekMetrics"
import { limitState } from "../utils/nutrientExtras"

const METRICS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
]
const H = 140 // bar area height in px

/** Last 7 days for one nutrient, with the goal line. Tap a day to open it. */
export default function WeekChart({ history, intake, selectedDate, onSelectDate, extra }) {
  const [metric, setMetric] = useState(() => rememberedMetric() || "calories")
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const pick = (k) => { setMetric(k); rememberMetric(k); setMenu(false) }
  const days = useMemo(() => getHistoricalSummary(history), [history])
  const isMore = !METRICS.some((x) => x.key === metric)
  // "More" nutrients: unknown days are empty bars (not zero); supplements are a separate lighter segment on top of food.
  const more = isMore ? weekSeries(metric, { history, dates: days.map((d) => d.date), supplements: extra?.supplements, calories: intake.calories, sex: extra?.sex, markers: extra?.markers, nameOf: (mk) => mk.name }) : null
  const m = isMore ? { key: metric, label: more.info.label, unit: more.info.unit } : METRICS.find((x) => x.key === metric)
  const goal = isMore ? more.info.target : Number(intake[metric]) || 0
  const values = isMore ? more.days.map((d) => d.value) : days.map((d) => Math.round(d[metric] || 0))
  const supp = isMore ? more.days.map((d) => d.supplement) : days.map(() => 0)
  const logged = values.filter((v) => v !== null && v > 0)
  const avg = isMore ? more.avg : logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length) : 0
  const top = Math.max(goal * 1.25, ...values.map((v, i) => (v ?? 0) + supp[i]), 1)
  const limit = isMore && more.info.kind === "limit"

  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">This week</h2>
        <span className="text-xs text-gray-500 dark:text-gray-400">avg {avg.toLocaleString()} {m.unit} · {limit ? "limit" : "goal"} {Math.round(goal * 10) / 10 >= 100 ? Math.round(goal).toLocaleString() : Math.round(goal * 10) / 10}</span>
      </div>

      <div className="relative">
        <div className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1">
          {METRICS.map((x) => (
            <button key={x.key} type="button" onClick={() => pick(x.key)} aria-pressed={metric === x.key}
              className={`min-h-11 shrink-0 rounded-full px-2.5 text-xs font-medium ${metric === x.key
                ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>
              {x.label}
            </button>
          ))}
          <button type="button" onClick={() => setMenu((o) => !o)} aria-haspopup="menu" aria-expanded={menu} aria-pressed={isMore}
            className={`flex min-h-11 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-xs font-medium ${isMore ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900" : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>
            {isMore ? m.label : "More"} <ChevronDown size={12} aria-hidden />
          </button>
        </div>
        {menu && (
          <>
            <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(false)} />
            <div role="menu" aria-label="More nutrients" className="absolute right-0 top-full z-20 mt-1 max-h-72 w-60 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-800">
              {MORE_GROUPS.map((g) => (
                <div key={g.label}>
                  <p className="px-3 pb-0.5 pt-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{g.label}</p>
                  {g.keys.map((k) => (
                    <button key={k} type="button" role="menuitem" onClick={() => pick(k)} className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm ${metric === k ? "bg-gray-100 font-semibold dark:bg-gray-700" : ""}`}><NutrientBadge k={k} />{weekSeries(k, { history: [], dates: [], calories: intake.calories, sex: extra?.sex, markers: extra?.markers }).info.label}</button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="relative mt-4" style={{ height: H + 22 }}>
        {goal > 0 && (
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-gray-400 dark:border-gray-500"
            style={{ top: H - (goal / top) * H }} aria-hidden>
            <span className="absolute -top-4 right-0 text-[10px] text-gray-500">{limit ? "limit" : "goal"}</span>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-end justify-between gap-2" style={{ height: H }}>
          {days.map((d, i) => {
            const v = values[i]
            const unknown = v === null
            const sel = d.date === selectedDate
            const st = limit && !unknown ? limitState(v, goal).level : null
            const over = isMore ? st === "over" : metric === "calories" && goal && v > goal * 1.1
            const near = st === "near"
            return (
              <button key={d.date} type="button" onClick={() => onSelectDate(d.date)} aria-label={`${d.date}: ${unknown ? "no estimate" : `${v} ${m.unit}`}${supp[i] ? `, supplement ${supp[i]} ${m.unit}` : ""}`}
                className="flex h-full flex-1 flex-col justify-end">
                {supp[i] > 0 && <span className={`block w-full rounded-t-lg bg-sky-300/70 ${sel ? "opacity-100" : "opacity-50"}`} style={{ height: Math.max(3, (supp[i] / top) * H) }} />}
                <span className={`block w-full ${supp[i] > 0 ? "" : "rounded-t-lg"} transition-all ${unknown ? "border border-dashed border-gray-300 bg-transparent dark:border-gray-600" : over ? "bg-rose-400" : near ? "bg-amber-400" : "bg-blue-500"} ${sel ? "opacity-100" : unknown ? "opacity-100" : "opacity-40"}`}
                  style={{ height: unknown ? 3 : v ? Math.max(4, (v / top) * H) : 2 }} />
              </button>
            )
          })}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-between gap-2">
          {days.map((d) => (
            <span key={d.date} className={`flex-1 text-center text-[11px] ${d.date === selectedDate ? "font-semibold text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
              {new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "narrow" })}
            </span>
          ))}
        </div>
      </div>
      {isMore && more.missingDays > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
          {more.missingDays} day{more.missingDays > 1 ? "s have" : " has"} foods without estimates (empty bars).
          {extra?.onEstimate && <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await extra.onEstimate() } catch { /* shown as still empty */ } setBusy(false) }} className="min-h-11 rounded-full bg-rose-500 px-3 text-xs font-semibold text-white disabled:opacity-60">{busy ? "Estimating…" : "Estimate now"}</button>}
        </p>
      )}
      {isMore && supp.some((x) => x > 0) && <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400"><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-sky-300/70" aria-hidden />Light segment: supplements taken, shown apart from food.</p>}
      {isMore && <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">AI estimates, not lab results.</p>}
    </section>
  )
}
