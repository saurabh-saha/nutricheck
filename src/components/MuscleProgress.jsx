import { PART_LABEL } from "../utils/gymPlan"
import { partStatus } from "../utils/workoutStats"

const PILL = {
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  ontrack: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  behind: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
}

/**
 * This week against the plan, body part by body part: days, sets and total weight done of what's planned,
 * and whether you are behind. Tap one to show just that part below.
 *   plan: buildPlan(...)   week: partWeek(...)   volumes: plannedVolume(plan)
 */
export default function MuscleProgress({ plan, week, volumes, filter, onFilter, weekLabel = "" }) {
  const parts = Object.keys(plan.days).filter((p) => plan.days[p] > 0)
  return (
    <section aria-label="This week by body part" className="rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">This week by body part{weekLabel ? ` · ${weekLabel}` : ""}</h2>
        {filter !== "all" && <button type="button" onClick={() => onFilter("all")} className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">Show all</button>}
      </div>
      <ul className="space-y-2">
        {parts.map((p) => {
          const done = week[p] || { days: 0, sets: 0, volume: 0 }
          const plannedSets = plan.weeklySets[p] || 0
          const plannedKg = volumes[p] || 0
          const st = partStatus({ doneSets: done.sets, plannedSets })
          const pct = plannedSets ? Math.min(100, Math.round((done.sets / plannedSets) * 100)) : 0
          return (
            <li key={p}>
              <button type="button" onClick={() => onFilter(filter === p ? "all" : p)} aria-pressed={filter === p}
                className={`w-full rounded-xl border p-2.5 text-left transition ${filter === p ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-500/10" : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/60"}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{PART_LABEL[p]}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${PILL[st.state]}`}>
                    {st.state === "done" ? "✓ Done" : st.state === "behind" ? `Behind · ${st.toGo} ${st.toGo === 1 ? "set" : "sets"} to go` : `On track · ${st.toGo} to go`}
                  </span>
                </span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                  <span className={`block h-full rounded-full ${st.state === "done" ? "bg-emerald-500" : st.state === "behind" ? "bg-amber-400" : "bg-blue-500"}`} style={{ width: `${Math.max(pct, done.sets ? 6 : 0)}%` }} />
                </span>
                <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-gray-600 dark:text-gray-300">
                  <span><b>{done.days}</b> of {plan.days[p]} {plan.days[p] === 1 ? "day" : "days"}</span>
                  <span><b>{done.sets}</b> of {plannedSets} sets</span>
                  <span><b>{done.volume.toLocaleString()}</b>{plannedKg ? ` of ${plannedKg.toLocaleString()}` : ""} kg</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
