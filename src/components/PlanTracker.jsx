import { useState } from "react"
import { ArrowUp, Check, Minus, TrendingUp } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"

const kgOf = (v) => (v === "" || v == null ? "" : String(v))

/**
 * The planned workout as a checklist. Every planned set is a row with its target (reps × kg);
 * type what you actually did and tick it, and it is logged. Rows already logged show what you did
 * against the target.
 *   session: a plan session   cards: today's logged cards   notes: { exerciseId: { kg, up } } progress from last time
 */
export default function PlanTracker({ session, cards, notes = {}, onLogSet }) {
  const [draft, setDraft] = useState({})
  const [busy, setBusy] = useState(null)

  const rows = session.exercises.map((ex) => {
    const card = cards.find((c) => c.exerciseId === ex.id && c.kind === "reps")
    return { ex, card, done: card?.sets.length ?? 0 }
  })
  const planned = rows.reduce((t, r) => t + r.ex.sets, 0)
  const doneSets = rows.reduce((t, r) => t + Math.min(r.done, r.ex.sets), 0)
  const finished = planned > 0 && doneSets >= planned
  const volume = Math.round(rows.reduce((t, r) => t + (r.card?.volume ?? 0), 0))
  const under = rows.reduce((t, r) => t + (r.card?.sets ?? []).slice(0, r.ex.sets).filter((s, i) => {
    const p = r.card.planned[i] ?? r.ex.setsDetail[i]
    return p && (s.reps < p.reps || (p.kg && s.kg < p.kg))
  }).length, 0)

  const val = (key, field, fallback) => draft[key]?.[field] ?? fallback
  const edit = (key, field, v) => setDraft((d) => ({ ...d, [key]: { ...d[key], [field]: v } }))

  const tick = async (ex, i) => {
    const key = `${ex.id}:${i}`
    setBusy(key)
    try {
      await onLogSet(ex, i, {
        reps: Math.max(1, Math.round(Number(val(key, "reps", ex.setsDetail[i].reps)) || ex.setsDetail[i].reps)),
        kg: Math.max(0, Number(val(key, "kg", kgOf(ex.setsDetail[i].kg))) || 0),
      })
    } finally { setBusy(null) }
  }

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1 flex items-baseline justify-between text-xs text-gray-600 dark:text-gray-300">
          <span className="font-semibold">{doneSets} of {planned} sets</span>
          {finished ? <span className="font-semibold text-emerald-600 dark:text-emerald-400">Session done 🎉</span> : <span>{planned - doneSets} to go</span>}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"><div className={`h-full rounded-full transition-all ${finished ? "bg-emerald-500" : "bg-orange-500"}`} style={{ width: `${planned ? (doneSets / planned) * 100 : 0}%` }} /></div>
        {finished && (
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
            {volume > 0 ? `${volume.toLocaleString()} kg lifted. ` : ""}{under === 0 ? "Every set hit its target: the weights go up next time." : `${under} ${under === 1 ? "set was" : "sets were"} under target, so those weights stay.`}
          </p>
        )}
      </div>

      {rows.map(({ ex, card, done }) => {
        const note = notes[ex.id]
        const extra = Math.max(0, done - ex.sets)
        return (
          <div key={ex.id} className="rounded-2xl bg-white p-3 dark:bg-gray-900">
            <div className="flex items-center gap-2.5">
              <ExerciseIcon id={ex.id} category={ex.part} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{ex.name}</p>
                {note?.up && <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"><TrendingUp size={11} /> Up to {note.kg} kg: you hit every set last time</p>}
                {note && !note.up && <p className="text-[11px] text-gray-500 dark:text-gray-400">Same weight again: last time fell short</p>}
              </div>
              <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{Math.min(done, ex.sets)}/{ex.sets}</span>
            </div>

            <ul className="mt-2 space-y-1.5">
              {Array.from({ length: ex.sets + extra }, (_, i) => {
                const target = ex.setsDetail[i]
                const key = `${ex.id}:${i}`
                if (i < done) {
                  const actual = card.sets[i]
                  const goal = card.planned[i] ?? target
                  const met = !goal || (actual.reps >= goal.reps && (!goal.kg || actual.kg >= goal.kg))
                  const above = goal && (actual.reps > goal.reps || actual.kg > (goal.kg || 0))
                  return (
                    <li key={key} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-2 rounded-xl bg-emerald-50 px-2 py-1.5 dark:bg-emerald-900/15">
                      <span className="text-center text-xs font-semibold text-gray-500">{i + 1}</span>
                      <span className="text-sm font-semibold tabular-nums">{actual.reps} × {actual.kg ? `${actual.kg} kg` : "BW"}
                        {goal && <span className="ml-2 text-[11px] font-normal text-gray-500 dark:text-gray-400">target {goal.reps} × {goal.kg ? `${goal.kg} kg` : "BW"}</span>}
                      </span>
                      <span className={`grid h-7 w-7 place-items-center rounded-full ${met ? "bg-emerald-500 text-white" : "bg-amber-400 text-white"}`} aria-label={met ? (above ? "Beat the target" : "Hit the target") : "Under the target"}>
                        {met ? (above ? <ArrowUp size={15} /> : <Check size={15} />) : <Minus size={15} />}
                      </span>
                    </li>
                  )
                }
                const isNext = i === done
                return (
                  <li key={key} className={`grid grid-cols-[1.5rem_1fr_1fr_auto] items-center gap-2 rounded-xl px-2 py-1.5 ${isNext ? "bg-orange-50 dark:bg-orange-900/15" : "opacity-60"}`}>
                    <span className="text-center text-xs font-semibold text-gray-500">{i + 1}</span>
                    <label className="flex items-center gap-1 text-xs text-gray-500">
                      <input type="number" inputMode="numeric" min={1} max={500} aria-label={`${ex.name} set ${i + 1} reps`} value={val(key, "reps", target.reps)}
                        onChange={(e) => edit(key, "reps", e.target.value)} className="w-full min-w-0 rounded-lg bg-gray-100 px-2 py-1.5 text-center text-sm font-bold tabular-nums outline-none focus:ring-2 focus:ring-orange-500 dark:bg-gray-800" />reps
                    </label>
                    <label className="flex items-center gap-1 text-xs text-gray-500">
                      <input type="number" inputMode="decimal" min={0} step={2.5} max={500} placeholder="BW" aria-label={`${ex.name} set ${i + 1} weight in kg`} value={val(key, "kg", kgOf(target.kg))}
                        onChange={(e) => edit(key, "kg", e.target.value)} className="w-full min-w-0 rounded-lg bg-gray-100 px-2 py-1.5 text-center text-sm font-bold tabular-nums outline-none placeholder:text-xs placeholder:font-normal focus:ring-2 focus:ring-orange-500 dark:bg-gray-800" />kg
                    </label>
                    <button type="button" disabled={!isNext || busy === key} onClick={() => tick(ex, i)} aria-label={`Log set ${i + 1} of ${ex.name}`}
                      className={`grid h-8 w-8 place-items-center rounded-full ${isNext ? "bg-orange-500 text-white active:scale-90" : "bg-gray-200 text-gray-400 dark:bg-gray-700"}`}><Check size={16} /></button>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
