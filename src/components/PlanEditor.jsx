import { useMemo, useState } from "react"
import { ArrowDown, ArrowUp, Minus, Plus, Search, Trash2, X } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"
import { HowToIcon } from "./GymPlanView"
import { fuzzyFilter } from "../utils/fuzzy"
import { EXERCISES, categoryLabel, customExercises, exerciseById } from "../utils/exercises"
import { MAX_DAYS, PARTS, planEdit } from "../utils/gymPlan"

const input = "w-full min-w-0 rounded-lg bg-gray-100 px-2 py-1.5 text-center text-sm font-bold tabular-nums outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800"
const IconBtn = ({ label, onClick, disabled, children, danger }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full disabled:opacity-30 ${danger ? "text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30" : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"}`}>{children}</button>
)

// Pick a lift to add to a day: search, or browse by body part.
function ExercisePicker({ taken, onPick, onClose }) {
  const [q, setQ] = useState("")
  const [part, setPart] = useState("all")
  const all = useMemo(() => [...EXERCISES, ...customExercises()].filter((e) => e.kind === "reps" && PARTS.includes(e.category)), [])
  const list = useMemo(() => {
    const inPart = part === "all" ? all : all.filter((e) => e.category === part)
    return q.trim().length >= 2 ? fuzzyFilter(q.trim(), all, (e) => e.name) : inPart
  }, [all, part, q])
  return (
    <div className="mt-2 rounded-xl border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800/60">
      <div className="flex items-center gap-2">
        <label className="relative flex-1">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises" aria-label="Search exercises to add" autoFocus
            className="w-full rounded-lg bg-white py-1.5 pl-8 pr-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-900" />
        </label>
        <IconBtn label="Close" onClick={onClose}><X size={16} /></IconBtn>
      </div>
      <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1" role="group" aria-label="Body part">
        {["all", ...PARTS].map((p) => (
          <button key={p} type="button" aria-pressed={part === p && q.trim().length < 2} onClick={() => { setPart(p); setQ("") }}
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${part === p && q.trim().length < 2 ? "bg-blue-600 text-white" : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>{p === "all" ? "All" : categoryLabel(p)}</button>
        ))}
      </div>
      <ul className="mt-2 max-h-56 divide-y divide-gray-100 overflow-y-auto rounded-lg bg-white dark:divide-gray-800 dark:bg-gray-900">
        {list.length === 0 && <li className="p-3 text-center text-xs text-gray-500">No match.</li>}
        {list.map((e) => (
          <li key={e.id}>
            <button type="button" disabled={taken.includes(e.id)} onClick={() => onPick(e.id)} className="flex w-full items-center gap-2.5 px-2.5 py-2 text-left disabled:opacity-40">
              <ExerciseIcon id={e.id} category={e.category} size={30} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm">{e.name}</span><span className="block text-[11px] text-gray-500">{categoryLabel(e.category)}{taken.includes(e.id) ? " · already in this day" : ""}</span></span>
              {!taken.includes(e.id) && <Plus size={16} className="text-blue-600 dark:text-blue-400" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Edit the plan: days (add, remove, rename, reorder), the exercises in each, and every set's reps and weight.
 *   plan: the stored form ({ sessions: [{ name, exercises: [{ id, sets: [{ reps, kg }] }] }] })   onChange(plan)
 */
export default function PlanEditor({ plan, onChange, onHowTo, hasVideo }) {
  const [adding, setAdding] = useState(null) // day index whose picker is open
  const n = plan.sessions.length
  return (
    <div className="space-y-3">
      {plan.sessions.map((s, i) => (
        <div key={i} className="rounded-2xl bg-white p-3 dark:bg-gray-900">
          <div className="flex items-center gap-1">
            <input value={s.name} onChange={(e) => onChange(planEdit.renameDay(plan, i, e.target.value))} aria-label={`Day ${i + 1} name`} maxLength={40}
              className="min-w-0 flex-1 rounded-lg bg-gray-100 px-2.5 py-1.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800" />
            <IconBtn label="Move day up" disabled={i === 0} onClick={() => onChange(planEdit.moveDay(plan, i, -1))}><ArrowUp size={15} /></IconBtn>
            <IconBtn label="Move day down" disabled={i === n - 1} onClick={() => onChange(planEdit.moveDay(plan, i, 1))}><ArrowDown size={15} /></IconBtn>
            <IconBtn label={`Delete day ${i + 1}`} danger disabled={n <= 1} onClick={() => { if (window.confirm(`Delete "${s.name}" from your plan?`)) onChange(planEdit.removeDay(plan, i)) }}><Trash2 size={15} /></IconBtn>
          </div>

          <ul className="mt-2 space-y-2">
            {s.exercises.map((e, j) => {
              const ex = exerciseById(e.id)
              return (
                <li key={e.id} className="rounded-xl border border-gray-100 p-2 dark:border-gray-800">
                  <div className="flex items-center gap-2">
                    <HowToIcon id={e.id} name={ex?.name ?? e.id} part={ex?.category} onHowTo={onHowTo} hasVideo={hasVideo?.(e.id)} size={30} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{ex?.name ?? e.id}</span>
                    <IconBtn label={`Move ${ex?.name} up`} disabled={j === 0} onClick={() => onChange(planEdit.moveExercise(plan, i, j, -1))}><ArrowUp size={14} /></IconBtn>
                    <IconBtn label={`Move ${ex?.name} down`} disabled={j === s.exercises.length - 1} onClick={() => onChange(planEdit.moveExercise(plan, i, j, 1))}><ArrowDown size={14} /></IconBtn>
                    <IconBtn label={`Remove ${ex?.name}`} danger onClick={() => onChange(planEdit.removeExercise(plan, i, j))}><X size={15} /></IconBtn>
                  </div>
                  <div className="mt-1.5 space-y-1.5">
                    <div className="grid grid-cols-[1.5rem_1fr_1fr_2rem] gap-2 px-1 text-[10px] text-gray-500"><span>Set</span><span>Reps</span><span>Weight (kg)</span><span /></div>
                    {e.sets.map((x, k) => (
                      <div key={k} className="grid grid-cols-[1.5rem_1fr_1fr_2rem] items-center gap-2">
                        <span className="text-center text-xs font-semibold text-gray-500">{k + 1}</span>
                        <input type="number" inputMode="numeric" min={1} max={100} aria-label={`${ex?.name} set ${k + 1} reps`} value={x.reps || ""}
                          onChange={(ev) => onChange(planEdit.setSet(plan, i, j, k, { reps: Math.min(100, Math.max(0, Math.round(Number(ev.target.value)) || 0)) }))} className={input} />
                        <input type="number" inputMode="decimal" min={0} step={2.5} max={500} placeholder="body" aria-label={`${ex?.name} set ${k + 1} weight in kg`} value={x.kg ?? ""}
                          onChange={(ev) => onChange(planEdit.setSet(plan, i, j, k, { kg: ev.target.value === "" ? null : Math.min(500, Math.max(0, Number(ev.target.value))) }))} className={`${input} placeholder:text-xs placeholder:font-normal`} />
                        <IconBtn label={`Remove set ${k + 1}`} disabled={e.sets.length < 2} onClick={() => onChange(planEdit.removeSet(plan, i, j, k))}><Minus size={14} /></IconBtn>
                      </div>
                    ))}
                    <button type="button" onClick={() => onChange(planEdit.addSet(plan, i, j))} disabled={e.sets.length >= 8}
                      className="flex w-full items-center justify-center gap-1 rounded-lg bg-gray-100 py-1.5 text-xs font-semibold text-blue-700 disabled:opacity-40 dark:bg-gray-800 dark:text-blue-300"><Plus size={13} /> Add set</button>
                  </div>
                </li>
              )
            })}
          </ul>

          {s.exercises.length === 0 && <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">Add at least one exercise, or this day is left out.</p>}
          {s.exercises.length > 4 && <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">That's a long session ({s.exercises.length} exercises). Four or fewer keeps it quick.</p>}
          {adding === i
            ? <ExercisePicker taken={s.exercises.map((e) => e.id)} onClose={() => setAdding(null)} onPick={(id) => { onChange(planEdit.addExercise(plan, i, id)); setAdding(null) }} />
            : <button type="button" onClick={() => setAdding(i)} className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-gray-300 py-2 text-sm font-semibold text-blue-600 dark:border-gray-600 dark:text-blue-400"><Plus size={15} /> Add exercise</button>}
        </div>
      ))}
      <button type="button" onClick={() => onChange(planEdit.addDay(plan))} disabled={n >= MAX_DAYS}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-2.5 text-sm font-semibold text-white disabled:opacity-40"><Plus size={16} /> Add a day{n >= MAX_DAYS ? ` (up to ${MAX_DAYS})` : ""}</button>
    </div>
  )
}
