import { useState } from "react"
import { ChevronRight, Plus, RotateCcw } from "lucide-react"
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
      onKeyDown={(e) => { if (e.key === "Enter") open(e) }} className="relative -m-2.5 shrink-0 rounded-xl p-2.5 active:bg-blue-50 dark:active:bg-blue-900/30">
      <ExerciseIcon id={id} category={part} size={size} />
      {hasVideo && <span aria-hidden className="absolute right-[3px] top-1/2 grid h-3.5 w-3.5 -translate-y-1/2 place-items-center rounded-full bg-blue-600 text-[7px] text-white ring-2 ring-gray-50 dark:ring-gray-800">▶</span>}
    </span>
  )
}

// tabbed: one day at a time, picked from a row of day chips (the planner page), so a week isn't a long scroll.
export default function GymPlanView({ plan, onPick, onAdd, editedDays = [], onResetDay, compact = false, weekdays, onHowTo, hasVideo, tabbed = false, initialDay = 0 }) {
  const [picked, setPicked] = useState(initialDay)
  if (!plan) return null
  const day = Math.min(picked, plan.sessions.length - 1)
  return (
    <div className="space-y-3">
      {tabbed && plan.sessions.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Day of the week">
          {plan.sessions.map((s, i) => (
            <button key={i} type="button" role="tab" aria-selected={day === i} onClick={() => setPicked(i)}
              className={`flex shrink-0 flex-col rounded-2xl px-3.5 py-2 text-left transition active:scale-[0.97] ${day === i ? "bg-blue-600 text-white" : "bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-200"}`}>
              <span className="text-sm font-bold">{weekdays?.[i] ?? `Day ${i + 1}`}</span>
              <span className={`max-w-[6.5rem] truncate text-[10px] ${day === i ? "text-blue-100" : "text-gray-500 dark:text-gray-400"}`}>{s.name}</span>
            </button>
          ))}
        </div>
      )}
      {plan.sessions.map((s, i) => (tabbed && i !== day ? null : (
        <div key={i} className="rounded-2xl bg-white p-3 dark:bg-gray-900">
          {!compact && (
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold">{weekdays?.[i] ?? `Day ${i + 1}`} · {s.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{s.parts.map((p) => PART_LABEL[p]).join(" · ")}</p>
            </div>
          )}
          <ul className={`${compact ? "" : "mt-2 "}divide-y divide-gray-100 dark:divide-gray-800`}>
            {s.exercises.map((e, j) => {
              // One column on the right for every row: "4 sets" or "3 sets". The reps and weights go under the name.
              // A tappable row stays plain (name and sets); the reps and weights are in the sheet it opens.
              const detail = onPick ? "" : e.pyramid ? pyramidText(e) : kgText(e) ? `${e.reps} reps at ${kgText(e)}` : `${e.reps} reps`;
              const row = (
                <>
                  <HowToIcon id={e.id} name={e.name} part={e.part} onHowTo={onHowTo} hasVideo={hasVideo?.(e.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{e.name}</span>
                    {detail && <span className="block text-[11px] text-gray-500 dark:text-gray-400">{detail}</span>}
                  </span>
                  <span className="w-14 shrink-0 text-right text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">{e.sets} {e.sets === 1 ? "set" : "sets"}</span>
                  {onPick && <ChevronRight size={16} aria-hidden className="-mr-1 shrink-0 text-gray-400" />}
                </>
              );
              return (
                <li key={j}>
                  {onPick
                    ? <button type="button" onClick={() => onPick(e, i)} aria-label={`${e.name}: change the sets`} className="flex w-full items-center gap-2 py-2 text-left active:bg-gray-50 dark:active:bg-gray-800">{row}</button>
                    : <div className="flex items-center gap-2 py-1.5">{row}</div>}
                </li>
              )
            })}
          </ul>
          {onAdd && (
            <div className="mt-1 flex gap-2">
              <button type="button" onClick={() => onAdd(i)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 py-2.5 text-sm font-semibold text-blue-600 active:scale-[0.99] dark:border-gray-600 dark:text-blue-400">
                <Plus size={16} aria-hidden /> Add exercise
              </button>
              {onResetDay && editedDays[i] && (
                <button type="button" onClick={() => onResetDay(i)} className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 active:scale-[0.99] dark:text-gray-300">
                  <RotateCcw size={15} aria-hidden /> Reset day
                </button>
              )}
            </div>
          )}
        </div>
      )))}
    </div>
  )
}
