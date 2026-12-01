import { Link } from "react-router-dom"
import ExerciseIcon, { PartIcon } from "./ExerciseIcon"
import ListCard, { ListRow } from "./ListCard"
import AddButton from "./AddButton"
import { CATEGORIES, describeAmount, exerciseById } from "../utils/exercises"
import { PART_LABEL } from "../utils/gymPlan"
import { setsSummary } from "../utils/workoutStats"

const PART_BAR = { chest: "bg-blue-500", back: "bg-emerald-500", shoulders: "bg-amber-400", arms: "bg-rose-400", legs: "bg-violet-500", glutes: "bg-pink-400" }

/**
 * Today at a glance, laid out like the day's summary on Track: a ring on the left (sets still to do), and on the
 * right one bar per body part (sets done of planned). Volume and calories are in the week chart further down.
 *   summary: daySummary(session, cards)
 */
export function WorkoutSummary({ summary }) {
  const { planned, done, total, rows } = summary
  const hasPlan = planned !== null
  const left = hasPlan ? Math.max(0, planned - done) : 0
  const complete = hasPlan && planned > 0 && left === 0
  const size = 104, stroke = 10, r = (size - stroke) / 2, c = 2 * Math.PI * r
  const pct = hasPlan && planned ? Math.min(done / planned, 1) : 0
  return (
    <section className="flex items-center gap-4 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Today's sets">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img"
        aria-label={hasPlan ? `${done} of ${planned} planned sets done` : `${total} sets today`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="currentColor" className="text-gray-200 dark:text-gray-700" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" stroke={complete ? "#10b981" : "#3b82f6"}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s ease" }} />
        <text x="50%" y="47%" textAnchor="middle" className="fill-current text-xl font-bold">{!hasPlan ? total : complete ? "Done" : left}</text>
        <text x="50%" y="64%" textAnchor="middle" className="fill-gray-500 text-[10px]">{!hasPlan ? "sets today" : complete ? "plan complete" : "sets left"}</text>
      </svg>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm">
          <b>{hasPlan ? done : total}</b>{" "}
          <span className="text-gray-500 dark:text-gray-400">{hasPlan ? `/ ${planned} sets` : total === 1 ? "set" : "sets"}</span>
        </p>
        {rows.length === 0 && <p className="text-xs text-gray-500 dark:text-gray-400">Nothing logged yet.</p>}
        {rows.map((row) => (
          <div key={row.part}>
            <div className="flex justify-between text-xs">
              <span>{PART_LABEL[row.part] ?? row.part}</span>
              <span className="text-gray-500 dark:text-gray-400">{row.planned ? `${row.done} / ${row.planned}` : row.done} sets</span>
            </div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              <div className={`h-full rounded-full ${PART_BAR[row.part] ?? "bg-blue-500"} transition-all`} style={{ width: `${row.planned ? Math.min(100, (row.done / row.planned) * 100) : 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * The day's logged exercises by body part, the way food is by meal on Track: a heading with its own Add, the
 * exercises under it, and the link to History below the card.
 *   cards: the day's logged cards   onAddSet(card): one more set like the last   onAddPart(part): add to that body part
 */
export function ExerciseFeed({ cards, onAddSet, onAddPart, onHowTo, has }) {
  const groups = CATEGORIES.map((c) => ({ ...c, items: cards.filter((x) => x.category === c.key) })).filter((g) => g.items.length)
  if (!groups.length) {
    return <p className="rounded-3xl bg-gray-50 px-4 py-5 text-center text-sm text-gray-500 dark:bg-gray-800/70 dark:text-gray-400">Nothing logged for this day yet. Tap Add exercise below.</p>
  }
  return (
    <ListCard aria-label="Logged exercises">
      {groups.map((g, i) => {
        const volume = Math.round(g.items.reduce((t, c) => t + c.volume, 0))
        return (
          <ListRow key={g.key} first={i === 0}>
            <div className="flex items-center gap-2">
              <PartIcon part={g.key} />
              <span className="font-semibold">{g.key === "other" ? "Cardio & other" : g.label}</span>
              {volume > 0 && <span className="text-sm text-gray-500 dark:text-gray-400">· {volume.toLocaleString()} kg</span>}
              {g.key !== "other" && <AddButton className="ml-auto" ariaLabel={`Add to ${g.label}`} onClick={() => onAddPart(g.key)} />}
            </div>
            <ul className="mt-2 space-y-1.5">
              {g.items.map((c) => (
                <li key={c.key} className="flex items-center gap-3 rounded-2xl bg-white/60 p-1.5 dark:bg-gray-900/40">
                  {onHowTo && c.kind === "reps"
                    ? <span role="button" tabIndex={0} aria-label={`How to do ${c.name}`} title="How to do it"
                        onClick={() => onHowTo({ id: c.exerciseId, name: c.name, part: c.category })} onKeyDown={(e) => { if (e.key === "Enter") onHowTo({ id: c.exerciseId, name: c.name, part: c.category }) }}
                        className="relative -m-1 rounded-xl p-1 active:bg-blue-50 dark:active:bg-blue-900/30">
                        <ExerciseIcon id={c.exerciseId} category={c.category} size={32} />
                        {has?.(c.exerciseId) && <span aria-hidden className="absolute -bottom-0.5 -right-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-blue-600 text-[7px] text-white">▶</span>}
                      </span>
                    : <ExerciseIcon id={c.exerciseId} category={c.category} size={32} />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{c.name}</span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {c.kind === "reps" ? setsSummary(c.sets) : `${describeAmount(exerciseById(c.exerciseId) ?? { kind: c.kind }, c.entry.amount)} · ${Math.round(c.calories)} kcal`}
                    </span>
                  </span>
                  {c.kind === "reps" && <AddButton label="Set" ariaLabel={`Add set to ${c.name}`} onClick={() => onAddSet(c)} />}
                </li>
              ))}
            </ul>
          </ListRow>
        )
      })}
      <Link to="/history?type=exercise" className="block px-2 pb-1 pt-2 text-center text-xs font-medium text-gray-500 hover:text-blue-600 dark:text-gray-400">
        Edit or delete in History →
      </Link>
    </ListCard>
  )
}
