import { Link } from "react-router-dom"
import { Plus } from "lucide-react"
import ExerciseIcon from "./ExerciseIcon"
import { CATEGORIES, describeAmount, exerciseById } from "../utils/exercises"
import { lastTime, progressFor, setsSummary } from "../utils/workoutStats"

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

/** The day's exercises as cards: last time, progress, every set, and a one-tap + Set. */
export function ExerciseFeed({ cards, entries, onAddSet }) {
  return (
    <section aria-label="Logged exercises" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">Logged exercises ({cards.length})</h2>
        <Link to="/history?type=exercise" className="text-[11px] font-medium text-blue-600 dark:text-blue-400">Edit or remove in History</Link>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 px-6 py-5 text-center dark:border-gray-600">
          <p className="text-sm font-bold">No exercises logged for this day</p>
          <p className="mx-auto mt-1 max-w-[260px] text-xs text-gray-500 dark:text-gray-400">Tap Add exercise below to log one.</p>
        </div>
      ) : (
        cards.map((c) => <Card key={c.key} card={c} entries={entries} onAddSet={onAddSet} />)
      )}
    </section>
  )
}

function Card({ card, entries, onAddSet }) {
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
