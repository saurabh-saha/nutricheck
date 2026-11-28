import { useEffect, useState } from "react"
import { Minus, Plus, X, Clock } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"
import { CATEGORIES, describeAmount, exerciseById } from "../utils/exercises"
import { WEEKLY_SET_TARGET, lastTime, progressFor, setsSummary } from "../utils/workoutStats"

const BADGE = {
  pr: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  beat: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  match: "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200",
  standard: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
}
const labelOf = (key) => CATEGORIES.find((c) => c.key === key)?.label ?? key

/** Three numbers for the day: volume, working sets, progress against last time. */
export function KpiStrip({ totals, cards, entries }) {
  const progress = cards.map((c) => progressFor(entries, c).type)
  const prs = progress.filter((t) => t === "pr").length
  const beats = progress.filter((t) => t === "pr" || t === "beat").length
  const any = totals.sets > 0
  const bw = totals.bodyweightReps
  const Card = ({ label, big, small, tone = "" }) => (
    <div className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
      <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">{label}</span>
      <div className="mt-1">
        <div className={`text-lg font-extrabold leading-tight tracking-tight tabular-nums ${tone}`}>{big}</div>
        <div className="mt-0.5 text-[11px] font-medium text-gray-500 dark:text-gray-400">{small}</div>
      </div>
    </div>
  )
  return (
    <section aria-label="Today's numbers" className="grid grid-cols-3 gap-2.5">
      <Card label="Volume"
        big={totals.volume > 0 ? `${totals.volume.toLocaleString()} kg` : bw > 0 ? `${bw} reps` : "0 kg"}
        small={totals.volume > 0 ? (bw > 0 ? `+ ${bw} BW reps` : "weight × reps") : bw > 0 ? "bodyweight" : "nothing yet"} />
      <Card label="Working sets" big={`${totals.sets} ${totals.sets === 1 ? "set" : "sets"}`} small={`${totals.reps} total reps`} />
      <Card label="Progress" tone={prs ? "text-amber-500" : ""}
        big={prs ? `${prs} PR 🏆` : any ? (beats ? "Up ↑" : "Steady") : "—"}
        small={beats ? `${beats} ${beats === 1 ? "beat" : "beats"} vs last` : any ? "first time or matched" : "rest day"} />
    </section>
  )
}

/** Sets in the last 7 days per muscle against a weekly target. Tap one to filter the day. */
export function MuscleStrip({ week, filter, onFilter }) {
  return (
    <section aria-label="This week by muscle" className="rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">
          7-day muscle sets <span className="font-medium normal-case tracking-normal text-gray-400">(aim for {WEEKLY_SET_TARGET}+)</span>
        </h2>
        {filter !== "all" && <button type="button" onClick={() => onFilter("all")} className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">Show all</button>}
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5">
        {week.map((m) => {
          const pct = Math.min(100, Math.round((m.sets / WEEKLY_SET_TARGET) * 100))
          const idle = m.sets === 0
          return (
            <button key={m.key} type="button" onClick={() => onFilter(filter === m.key ? "all" : m.key)} aria-pressed={filter === m.key}
              className={`w-[112px] shrink-0 rounded-xl border p-2.5 text-left transition ${filter === m.key ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-500/15" : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/60"}`}>
              <span className="flex items-center justify-between gap-1">
                <span className="truncate text-xs font-bold">{m.key === "legs" ? "Legs" : labelOf(m.key)}</span>
                <span className={`text-[10px] font-semibold ${idle ? "text-amber-500" : "text-gray-500 dark:text-gray-400"}`}>{m.lastLabel}</span>
              </span>
              <span className="mt-1.5 flex items-baseline gap-1">
                <span className={`text-sm font-extrabold tabular-nums ${idle ? "text-amber-500" : ""}`}>{m.sets}</span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">/ {WEEKLY_SET_TARGET} sets</span>
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <span className={`block h-full rounded-full ${idle ? "bg-amber-400/60" : "bg-blue-500"}`} style={{ width: `${Math.max(8, pct)}%` }} />
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** The day's exercises as cards: last time, progress, every set, and a one-tap + Set. */
export function ExerciseFeed({ cards, entries, filter, onAddSet, onRemove, onAdd }) {
  const shown = filter === "all" ? cards : cards.filter((c) => c.category === filter)
  const name = filter === "all" ? "Logged exercises" : `${labelOf(filter)} exercises`
  return (
    <section aria-label="Logged exercises" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">{name} ({shown.length})</h2>
        <span className="text-[11px] text-gray-500 dark:text-gray-400">Tap <b>+ Set</b> to log the next</span>
      </div>

      {shown.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-gray-300 p-6 text-center dark:border-gray-600">
          <p className="text-sm font-bold">{filter === "all" ? "No exercises logged for this day" : `No ${labelOf(filter)} sets logged`}</p>
          <p className="mx-auto max-w-[260px] text-xs text-gray-500 dark:text-gray-400">
            {filter === "all" ? "Start your session with the button above." : "Add a movement for this muscle group."}
          </p>
          <button type="button" onClick={() => onAdd(filter === "all" ? null : filter)}
            className="inline-flex items-center gap-1 rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white active:scale-95">
            <Plus size={15} /> {filter === "all" ? "Add exercise" : `Add to ${labelOf(filter)}`}
          </button>
        </div>
      ) : (
        <>
          {shown.map((c) => <Card key={c.key} card={c} entries={entries} onAddSet={onAddSet} onRemove={onRemove} />)}
          {filter !== "all" && (
            <button type="button" onClick={() => onAdd(filter)} className="flex w-full items-center justify-center gap-1 rounded-2xl border border-dashed border-gray-300 py-2.5 text-sm font-semibold text-orange-600 dark:border-gray-600 dark:text-orange-400">
              <Plus size={15} /> Add to {labelOf(filter)}
            </button>
          )}
        </>
      )}
    </section>
  )
}

function Card({ card, entries, onAddSet, onRemove }) {
  const strength = card.kind === "reps"
  const progress = progressFor(entries, card)
  const last = strength ? lastTime(entries, card) : null
  return (
    <article className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-start justify-between gap-2">
        <ExerciseIcon id={card.exerciseId} category={card.category} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-bold leading-snug">{card.name}</h3>
            <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">{labelOf(card.category)}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            {strength
              ? <>{last ? <>Last: <span className="font-medium text-gray-700 dark:text-gray-200">{setsSummary(last.sets)}</span></> : "First time"}{card.volume > 0 && <><span className="mx-1.5 opacity-50">•</span>{Math.round(card.volume).toLocaleString()} kg vol</>}</>
              : <>{describeAmount(exerciseById(card.exerciseId) ?? { kind: card.kind }, card.entry.amount)} · {Math.round(card.calories)} kcal</>}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1">
          {strength && <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${BADGE[progress.type]}`}>{progress.text}</span>}
          <button type="button" aria-label={`Remove ${card.name}`} onClick={() => onRemove(card)}
            className="grid h-7 w-7 place-items-center rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"><X size={15} /></button>
        </span>
      </div>

      {strength && (
        <div className="flex flex-wrap items-center gap-1.5">
          {card.sets.map((s, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900/60">
              <span className="font-semibold text-gray-400">{i + 1}</span>
              <span className="font-bold">{s.reps}</span>
              <span className="text-gray-500 dark:text-gray-400">× {s.kg ? `${s.kg} kg` : "BW"}</span>
            </span>
          ))}
          <button type="button" onClick={() => onAddSet(card)} title="Log another set like the last"
            className="inline-flex items-center gap-1 rounded-xl border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 active:scale-95 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300">
            <Plus size={13} /> Set
          </button>
        </div>
      )}
    </article>
  )
}

/** Counts down after a set is logged. `nonce` changes each time one is. */
export function RestTimer({ nonce, seconds = 90 }) {
  const [left, setLeft] = useState(null) // null: hidden
  useEffect(() => { if (nonce) setLeft(seconds) }, [nonce]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (left === null) return undefined
    const t = setTimeout(() => setLeft((l) => (l === null ? null : l > 0 ? l - 1 : null)), left > 0 ? 1000 : 2500)
    return () => clearTimeout(t)
  }, [left])
  if (left === null) return null
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0")
  return (
    <div role="timer" className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center justify-between rounded-2xl border border-blue-300 bg-white/95 px-4 py-3 shadow-xl backdrop-blur dark:border-blue-500/40 dark:bg-gray-900/95">
      <span className="flex items-center gap-3">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300"><Clock size={16} /></span>
        <span>
          <span className="block text-[11px] font-medium text-gray-500 dark:text-gray-400">Rest</span>
          <span className="block text-base font-extrabold tabular-nums">{left > 0 ? `${mm}:${ss}` : "Ready!"}</span>
        </span>
      </span>
      <span className="flex items-center gap-1.5">
        <button type="button" onClick={() => setLeft((l) => (l === null ? l : l + 30))} className="rounded-xl bg-gray-100 px-2.5 py-1.5 text-xs font-semibold dark:bg-gray-800">+30s</button>
        <button type="button" aria-label="Dismiss timer" onClick={() => setLeft(null)} className="grid h-8 w-8 place-items-center rounded-xl bg-gray-100 text-gray-500 dark:bg-gray-800"><X size={15} /></button>
      </span>
    </div>
  )
}

/** The weekly target: workout days this week, and a streak of weeks that hit it. */
export function WeeklyGoal({ weekDays, goal, onGoal, streak }) {
  const done = Math.min(weekDays, goal)
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">This week: {weekDays} of {goal} workouts{weekDays >= goal ? " ✅" : ""}</p>
        <span className="flex items-center gap-1.5">
          <button type="button" aria-label="Fewer workouts per week" onClick={() => onGoal(Math.max(1, goal - 1))} className="grid h-7 w-7 place-items-center rounded-full bg-gray-100 dark:bg-gray-700"><Minus size={14} /></button>
          <button type="button" aria-label="More workouts per week" onClick={() => onGoal(Math.min(7, goal + 1))} className="grid h-7 w-7 place-items-center rounded-full bg-gray-100 dark:bg-gray-700"><Plus size={14} /></button>
        </span>
      </div>
      <div className="mt-2 flex gap-1.5" aria-hidden>
        {Array.from({ length: goal }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < done ? "bg-orange-500" : "bg-gray-200 dark:bg-gray-700"}`} />)}
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        {streak > 0 ? `🔥 ${streak}-week streak of hitting your target` : `Target: ${goal} workouts a week. Any day with exercise counts.`}
      </p>
    </section>
  )
}
