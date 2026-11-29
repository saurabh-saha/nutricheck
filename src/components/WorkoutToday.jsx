import { Link } from "react-router-dom"
import ExerciseIcon, { PartIcon } from "./ExerciseIcon"
import ListCard, { ListRow } from "./ListCard"
import AddButton from "./AddButton"
import { CATEGORIES, describeAmount, exerciseById } from "../utils/exercises"
import { setsSummary } from "../utils/workoutStats"

/** Three numbers for the day: volume, working sets (and how many are left), calories burned. */
export function KpiStrip({ totals, remaining = null }) {
  // Label on top, the big number at the bottom of every card so the three sit on one line; any note goes just above it.
  const Card = ({ label, big, note }) => (
    <div className="flex flex-col justify-between gap-1 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
      <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">{label}</span>
      <div>
        {note && <div className="text-[11px] font-medium leading-tight text-gray-500 dark:text-gray-400">{note}</div>}
        <div className="text-lg font-extrabold leading-tight tracking-tight tabular-nums">{big}</div>
      </div>
    </div>
  )
  return (
    <section aria-label="Today's numbers" className="grid grid-cols-3 gap-2.5">
      <Card label="Volume" big={`${totals.volume.toLocaleString()} kg`} />
      <Card label="Working sets" big={`${totals.sets} ${totals.sets === 1 ? "set" : "sets"}`}
        note={remaining === null ? null : remaining > 0 ? `(${remaining} to go)` : "(plan done)"} />
      <Card label="Calories burned" big={`${totals.burned.toLocaleString()} kcal`} />
    </section>
  )
}

/**
 * The day's logged exercises by body part, the way food is by meal on Track: a heading with its own Add, the
 * exercises under it, and the link to History below the card.
 *   cards: the day's logged cards   onAddSet(card): one more set like the last   onAddPart(part): add to that body part
 */
export function ExerciseFeed({ cards, onAddSet, onAddPart }) {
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
                  <ExerciseIcon id={c.exerciseId} category={c.category} size={32} />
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
