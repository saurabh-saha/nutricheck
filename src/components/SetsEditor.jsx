import { Minus, Plus } from "lucide-react"

/**
 * The sets of a lift: one row each with its own reps and weight (empty weight = bodyweight), plus "Add set".
 * Shared by Add exercise (logging) and the planner's exercise sheet (planning).
 *   sets: [{ reps, kg }]   onChange(sets)   max: most sets
 */
export default function SetsEditor({ sets, onChange, max = 20 }) {
  const setSet = (i, p) => onChange(sets.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const addSet = () => sets.length < max && onChange([...sets, { ...(sets[sets.length - 1] || { reps: 10, kg: 0 }) }])
  const removeSet = (i) => sets.length > 1 && onChange(sets.filter((_, j) => j !== i))
  return (
    <div className="rounded-2xl bg-gray-100 p-3 dark:bg-gray-800">
      <div className="mb-1 grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2 px-1 text-xs text-gray-500">
        <span>Set</span><span>Reps</span><span>Weight (kg)</span><span />
      </div>
      <ul className="space-y-2">
        {sets.map((x, i) => (
          <li key={i} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2">
            <span className="text-center text-sm font-semibold text-gray-500">{i + 1}</span>
            <input type="number" inputMode="numeric" min={1} max={500} aria-label={`Set ${i + 1} reps`} value={x.reps || ""}
              onChange={(e) => setSet(i, { reps: Math.min(500, Math.max(0, Math.round(Number(e.target.value)) || 0)) })}
              className="w-full rounded-xl bg-white px-3 py-2 text-center text-lg font-bold tabular-nums outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700" />
            <input type="number" inputMode="decimal" min={0} step={2.5} max={500} placeholder="body" aria-label={`Set ${i + 1} weight in kg`} value={x.kg || ""}
              onChange={(e) => setSet(i, { kg: Math.min(500, Math.max(0, Number(e.target.value) || 0)) })}
              className="w-full rounded-xl bg-white px-3 py-2 text-center text-lg font-bold tabular-nums outline-none placeholder:text-sm placeholder:font-normal focus:ring-2 focus:ring-blue-500 dark:bg-gray-700" />
            <button type="button" aria-label={`Remove set ${i + 1}`} onClick={() => removeSet(i)} disabled={sets.length < 2}
              className="grid h-11 w-11 place-items-center rounded-full text-gray-400 disabled:opacity-30"><Minus size={16} /></button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={addSet} disabled={sets.length >= max}
        className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-white py-2 text-sm font-medium text-blue-700 active:scale-[0.98] disabled:opacity-40 dark:bg-gray-700 dark:text-blue-300">
        <Plus size={15} /> Add set (copies the last)
      </button>
      <p className="mt-2 text-xs text-gray-500">Leave weight empty for bodyweight moves.</p>
    </div>
  )
}
