import { PART_LABEL } from "../utils/gymPlan"

const kgText = (e) => (e.kg === 0 ? "bodyweight" : e.kg ? `${e.kg} kg` : "start light")

// The sets of a pyramid, one by one: "30 × 12 · 35 × 10 · 40 × 8 · 45 × 6 kg".
const pyramidText = (e) => {
  const known = e.setsDetail.every((x) => x.kg)
  return known ? `${e.setsDetail.map((x) => `${x.kg} × ${x.reps}`).join(" · ")} kg` : `${e.setsDetail.map((x) => x.reps).join(" · ")} reps, adding weight each set`
}

/** A week of workouts: each day, its exercises, sets × reps and a starting weight. */
export default function GymPlanView({ plan, onPick, compact = false }) {
  if (!plan) return null
  return (
    <div className="space-y-3">
      {plan.sessions.map((s, i) => (
        <div key={i} className="rounded-2xl bg-white p-3 dark:bg-gray-900">
          {!compact && (
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold">Day {i + 1} · {s.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{s.parts.map((p) => PART_LABEL[p]).join(" · ")}</p>
            </div>
          )}
          <ul className={`${compact ? "" : "mt-2 "}divide-y divide-gray-100 dark:divide-gray-800`}>
            {s.exercises.map((e, j) => {
              const row = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{e.name}</span>
                    {e.pyramid && <span className="block text-[11px] text-gray-500 dark:text-gray-400">{pyramidText(e)}</span>}
                  </span>
                  {e.pyramid
                    ? <span className="shrink-0 text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">{e.sets} sets</span>
                    : (
                      <>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">{e.sets} × {e.reps}</span>
                        <span className="w-20 shrink-0 text-right text-xs text-gray-500 dark:text-gray-400">{kgText(e)}</span>
                      </>
                    )}
                </>
              )
              return (
                <li key={j}>
                  {onPick
                    ? <button type="button" onClick={() => onPick(e)} className="flex w-full items-center gap-2 py-2 text-left active:bg-gray-50 dark:active:bg-gray-800">{row}</button>
                    : <div className="flex items-center gap-2 py-1.5">{row}</div>}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {!compact && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Weekly hard sets: {Object.entries(plan.weeklySets).map(([p, n]) => `${PART_LABEL[p]} ${n}`).join(" · ")}.
          {Object.keys(plan.unmet || {}).length > 0 && ` A day holds at most 4 exercises, so ${Object.keys(plan.unmet).map((p) => PART_LABEL[p]).join(", ")} ${Object.keys(plan.unmet).length === 1 ? "got" : "got"} fewer days than you asked for. Add a training day or give another body part fewer days.`}
          {plan.unused > 0 && ` Your body-part days fit into ${plan.sessions.length} workouts, so ${plan.unused} of your training days ${plan.unused === 1 ? "isn't" : "aren't"} needed.`}
          {" "}Pyramids start a little under your weight and climb each set. Add 2.5 kg next time you finish every set with good form.
        </p>
      )}
    </div>
  )
}
