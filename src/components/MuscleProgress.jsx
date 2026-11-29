import { ChevronRight } from "lucide-react"
import { PART_LABEL } from "../utils/gymPlan"
import { partStatus } from "../utils/workoutStats"

const BAR = { done: "bg-emerald-500", ontrack: "bg-blue-500", behind: "bg-amber-400", none: "bg-gray-300" }

/**
 * This week against the plan, one slim row per body part: sets done of planned, and the weight lifted.
 * The bar is green when done, amber when behind the week's pace, blue otherwise. Tap a row to show just that part below.
 *   plan: buildPlan(...)   week: partWeek(...)   volumes: plannedVolume(plan)
 */
export default function MuscleProgress({ plan, week, volumes, filter, onFilter, weekLabel = "", hint = "" }) {
  const parts = Object.keys(plan.days).filter((p) => plan.days[p] > 0)
  return (
    <section aria-label="This week by body part" className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-1 flex items-center justify-between px-1">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">This week{weekLabel ? ` · ${weekLabel}` : ""}</h2>
        {filter !== "all"
          ? <button type="button" onClick={() => onFilter("all")} className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">Show all</button>
          : <span className="text-[11px] text-gray-400"><span className="text-amber-500">●</span> behind · <span className="text-emerald-500">●</span> done</span>}
      </div>
      {hint && <p className="px-1 text-[11px] text-gray-500 dark:text-gray-400">{hint}</p>}
      <ul className="mt-1.5 space-y-1.5">
        {parts.map((p) => {
          const done = week[p] || { days: 0, sets: 0, volume: 0 }
          const plannedSets = plan.weeklySets[p] || 0
          const kg = volumes[p] || 0
          const st = partStatus({ doneSets: done.sets, plannedSets })
          const pct = plannedSets ? Math.min(100, Math.round((done.sets / plannedSets) * 100)) : 0
          return (
            <li key={p}>
              <button type="button" onClick={() => onFilter(filter === p ? "all" : p)} aria-pressed={filter === p} aria-label={`${PART_LABEL[p]}: ${done.sets} of ${plannedSets} sets. Tap to add sets`}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition active:scale-[0.99] ${filter === p ? "border-blue-500 bg-blue-100 dark:bg-blue-500/20" : "border-blue-200/70 bg-blue-50/70 hover:bg-blue-100/80 dark:border-blue-400/20 dark:bg-blue-400/10 dark:hover:bg-blue-400/15"}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{PART_LABEL[p]}{st.state === "done" && <span className="ml-1 text-emerald-500">✓</span>}</span>
                    <span className="text-[11px] tabular-nums text-gray-500 dark:text-gray-400">
                      <b className="text-gray-800 dark:text-gray-100">{done.sets}</b>/{plannedSets} sets
                      {done.volume > 0 || kg > 0 ? <> · {done.volume.toLocaleString()}{kg ? `/${kg.toLocaleString()}` : ""} kg</> : null}
                    </span>
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/80 dark:bg-gray-700">
                    <span className={`block h-full rounded-full ${BAR[st.state]}`} style={{ width: `${Math.max(pct, done.sets ? 6 : 0)}%` }} />
                  </span>
                </span>
                <ChevronRight aria-hidden size={16} className="shrink-0 text-blue-400 dark:text-blue-300/70" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
