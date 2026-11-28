import { Scale } from "lucide-react"

/**
 * After a day over the goal: a few easy ways to even it out. Tapping one opens the sheet ready to add.
 * balance: { over, target, when: "today" | "yesterday", ways: [{ exercise, minutes, intensity, kcal }] } | null
 */
export default function BalanceCard({ balance, onPickWay }) {
  if (!balance) return null
  return (
    <div className="rounded-2xl bg-amber-50 p-3 dark:bg-amber-900/20">
      <p className="flex items-start gap-2 text-sm text-amber-900 dark:text-amber-100">
        <Scale size={16} className="mt-0.5 shrink-0" />
        <span>
          {balance.when === "today"
            ? <>Today is about <b>{Math.round(balance.over)} kcal</b> over.</>
            : <>Yesterday ran over: about <b>{Math.round(balance.over)} kcal</b> still to even out.</>}
          {balance.target < balance.over
            ? ` Burning around ${Math.round(balance.target)} of it is a solid session:`
            : balance.when === "yesterday" ? " An easy way to even it out today:" : " To even it out:"}
        </span>
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {balance.ways.map((w) => (
          <button key={w.exercise.id} type="button" onClick={() => onPickWay?.(w)}
            className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-amber-900 shadow-sm ring-1 ring-amber-200 active:scale-95 dark:bg-gray-800 dark:text-amber-100 dark:ring-amber-800">
            {w.exercise.name.replace(/ \(.*\)$/, "")} · {w.minutes} min
          </button>
        ))}
      </div>
    </div>
  )
}
