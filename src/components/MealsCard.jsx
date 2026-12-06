import { Sunrise, Sun, Cookie, Moon } from "lucide-react"
import { useState } from "react"
import FoodDetailSheet from "./FoodDetailSheet"
import ListCard, { ListRow } from "./ListCard"
import AddButton from "./AddButton"
import { MEALS } from "../utils/nutritionTracker"
import { cleanDishLabel } from "../utils/units"
import { foodIcon } from "../utils/foodIcon"

const MEAL_ICONS = { breakfast: Sunrise, lunch: Sun, snack: Cookie, dinner: Moon }
const kcal = (e) => Math.round(Number(e.nutrition?.calories) || 0)

// Your own photo when you took one; otherwise a food emoji picked from the name.
function Thumb({ entry }) {
  const photo = entry.imageUrl?.startsWith("data:") ? entry.imageUrl : null
  return photo
    ? <img src={photo} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover" />
    : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-xl dark:bg-gray-900" aria-hidden>{foodIcon(entry.dish, entry.nutrition)}</span>
}

/** The day's food by meal, each with its own "Add" so logging is one tap away. */
export default function MealsCard({ entries, onAdd, intake, onEdit }) {
  const [open, setOpen] = useState(null) // the food whose details are showing
  return (
    <ListCard>
      {MEALS.map((m, i) => {
        const Icon = MEAL_ICONS[m.key]
        const items = entries.filter((e) => (e.meal || "snack") === m.key)
        const total = items.reduce((s, e) => s + kcal(e), 0)
        return (
          <ListRow key={m.key} first={i === 0}>
            <div className="flex items-center gap-2">
              <Icon size={18} className="text-blue-600 dark:text-blue-400" />
              <span className="font-semibold">{m.label}</span>
              {total > 0 && <span className="text-sm text-gray-500 dark:text-gray-400">· {total} kcal</span>}
              <AddButton className="ml-auto" ariaLabel={`Add to ${m.label}`} onClick={() => onAdd(m.key)} />
            </div>
            {items.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {items.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => setOpen(e)} aria-label={`Details of ${cleanDishLabel(e.dish)}`}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white/60 p-1.5 text-left active:bg-white dark:bg-gray-900/40 dark:active:bg-gray-900/70">
                    <Thumb entry={e} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{cleanDishLabel(e.dish)}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        P {Math.round(e.nutrition?.protein || 0)}g · C {Math.round(e.nutrition?.carbs || 0)}g · F {Math.round(e.nutrition?.fat || 0)}g
                      </span>
                    </span>
                    <span className="pr-2 text-sm font-semibold">{kcal(e)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ListRow>
        )
      })}
      <FoodDetailSheet entry={open} intake={intake} onClose={() => setOpen(null)} onEdit={onEdit && ((e) => { setOpen(null); onEdit(e) })} />
    </ListCard>
  )
}
