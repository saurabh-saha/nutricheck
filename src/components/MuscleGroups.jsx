import { Plus, X } from "lucide-react"
import { CATEGORIES, describeAmount, exerciseById } from "../utils/exercises"
import { entryStats } from "../utils/workoutStats"

const line = (e) => describeAmount(exerciseById(e.exerciseId) ?? { kind: e.kind }, e.amount)

/** The day by muscle group, like meals on the Track page: add straight to Chest, Back and so on. */
export default function MuscleGroups({ entries, onAdd, onDelete }) {
  const groups = CATEGORIES.filter((c) => c.key !== "other")
  const other = entries.filter((e) => e.category === "other")
  const sections = [
    ...groups.map((g) => ({ ...g, items: entries.filter((e) => e.category === g.key), canAdd: true })),
    ...(other.length ? [{ key: "other", label: "Cardio & other", items: other, canAdd: false }] : []),
  ]
  return (
    <section className="space-y-3">
      {sections.map((g) => {
        const sets = g.items.reduce((t, e) => t + entryStats(e).sets, 0)
        const volume = Math.round(g.items.reduce((t, e) => t + entryStats(e).volume, 0))
        return (
          <div key={g.key} className="rounded-3xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold text-gray-900 dark:text-white">{g.label}</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {g.items.length ? `${sets} ${sets === 1 ? "set" : "sets"}${volume ? ` · ${volume.toLocaleString()} kg` : ""}` : "Nothing yet"}
                </p>
              </div>
              {g.canAdd && (
                <button type="button" onClick={() => onAdd(g.key)} aria-label={`Add to ${g.label}`}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-orange-500 px-3.5 py-2 text-sm font-semibold text-white active:scale-95">
                  <Plus size={15} /> Add
                </button>
              )}
            </div>
            {g.items.length > 0 && (
              <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-700">
                {g.items.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-900 dark:text-gray-100">{e.name}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">{line(e)}</span>
                    </span>
                    <button type="button" aria-label={`Remove ${e.name}`} onClick={() => onDelete?.(e.id)}
                      className="grid h-7 w-7 place-items-center rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"><X size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </section>
  )
}
