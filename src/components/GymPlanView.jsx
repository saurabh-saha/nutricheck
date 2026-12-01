import { PART_LABEL } from "../utils/gymPlan"
import ExerciseIcon from "./ExerciseIcon"

const kgText = (e) => (e.kg === 0 ? "bodyweight" : e.kg ? `${e.kg} kg` : "")

// The sets of a pyramid, one by one: "30 × 12 · 35 × 10 · 40 × 8 · 45 × 6 kg".
const pyramidText = (e) => {
  const known = e.setsDetail.every((x) => x.kg)
  return known ? `${e.setsDetail.map((x) => `${x.kg} × ${x.reps}`).join(" · ")} kg` : `${e.setsDetail.map((x) => x.reps).join(" · ")} reps, adding weight each set`
}

/** A week of workouts: each day, its exercises, sets × reps and a starting weight. */
// The icon opens how to do it (form cues, and the clip when there is one).
export function HowToIcon({ id, name, part, onHowTo, hasVideo, size = 26 }) {
  if (!onHowTo) return <ExerciseIcon id={id} category={part} size={size} />
  const open = (e) => { e.stopPropagation(); onHowTo({ id, name, part }) }
  return (
    <span role="button" tabIndex={0} aria-label={`How to do ${name}`} title="How to do it" onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter") open(e) }} className="relative -m-1 shrink-0 rounded-xl p-1 active:bg-blue-50 dark:active:bg-blue-900/30">
      <ExerciseIcon id={id} category={part} size={size} />
      {hasVideo && <span aria-hidden className="absolute -bottom-0.5 -right-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-blue-600 text-[7px] text-white">▶</span>}
    </span>
  )
}

export default function GymPlanView({ plan, onPick, compact = false, weekdays, onHowTo, hasVideo }) {
  if (!plan) return null
  return (
    <div className="space-y-3">
      {plan.sessions.map((s, i) => (
        <div key={i} className="rounded-2xl bg-white p-3 dark:bg-gray-900">
          {!compact && (
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold">{weekdays?.[i] ?? `Day ${i + 1}`} · {s.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{s.parts.map((p) => PART_LABEL[p]).join(" · ")}</p>
            </div>
          )}
          <ul className={`${compact ? "" : "mt-2 "}divide-y divide-gray-100 dark:divide-gray-800`}>
            {s.exercises.map((e, j) => {
              // One column on the right for every row: "4 sets" for a pyramid, "3 × 12" for straight sets.
              // The weights go under the name, so rows line up whether a weight is known or not.
              const detail = e.pyramid ? pyramidText(e) : kgText(e) ? `${e.reps} reps at ${kgText(e)}` : "";
              const row = (
                <>
                  <HowToIcon id={e.id} name={e.name} part={e.part} onHowTo={onHowTo} hasVideo={hasVideo?.(e.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{e.name}</span>
                    {detail && <span className="block text-[11px] text-gray-500 dark:text-gray-400">{detail}</span>}
                  </span>
                  <span className="w-14 shrink-0 text-right text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">{e.pyramid ? `${e.sets} sets` : `${e.sets} × ${e.reps}`}</span>
                </>
              );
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
          Weekly sets: {Object.entries(plan.weeklySets).filter(([p]) => PART_LABEL[p]).map(([p, n]) => `${PART_LABEL[p]} ${n}`).join(" · ")}.
          {" "}Pyramids start a little under your working weight and climb each set.
        </p>
      )}
    </div>
  )
}
