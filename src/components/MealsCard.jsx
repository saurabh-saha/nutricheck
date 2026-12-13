import { Sunrise, Sun, Cookie, Moon, ChevronDown } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import FoodDetailSheet from "./FoodDetailSheet"
import ListCard, { ListRow } from "./ListCard"
import AddButton from "./AddButton"
import { MEALS } from "../utils/nutritionTracker"
import { displayLabel } from "../utils/units"
import { foodIcon } from "../utils/foodIcon"
import { tagsOfEntry, TAGS } from "../utils/health/foodTags"
import { readChoices, writeChoices, isOpen, countText } from "../utils/mealCollapse.js"
import { flagsForTags } from "../utils/health/rules"

const MEAL_ICONS = { breakfast: Sunrise, lunch: Sun, snack: Cookie, dinner: Moon }
const kcal = (e) => Math.round(Number(e.nutrition?.calories) || 0)

// Your own photo when you took one; otherwise a food emoji picked from the name.
function Thumb({ entry }) {
  const photo = entry.imageUrl?.startsWith("data:") ? entry.imageUrl : null
  return photo
    ? <img src={photo} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover" />
    : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-xl dark:bg-gray-900" aria-hidden>{foodIcon(entry.dish, entry.nutrition)}</span>
}

// "Helps" / "Go easy" from the lab-report guidance, with the reason on hover and for screen readers. Nothing without a report.
function FoodFlags({ entry, guidance }) {
  if (!guidance?.items?.length) return null
  const { helps, hurts } = flagsForTags(tagsOfEntry(entry), guidance)
  if (!helps.length && !hurts.length) return null
  return (
    <span className="mt-0.5 flex flex-wrap gap-1">
      {helps.slice(0, 2).map((f) => <span key={`h${f.tag}`} title={f.why} aria-label={`Helps: ${TAGS[f.tag]}. ${f.why}`} className="rounded-full bg-emerald-100 px-1.5 text-[11px] text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">Helps · {TAGS[f.tag]}</span>)}
      {hurts.slice(0, 2).map((f) => <span key={`x${f.tag}`} title={f.why} aria-label={`Go easy: ${TAGS[f.tag]}. ${f.why}`} className="rounded-full bg-amber-100 px-1.5 text-[11px] text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">Go easy · {TAGS[f.tag]}</span>)}
    </span>
  )
}

/** The day's food by meal, each with its own "Add" so logging is one tap away. */
export default function MealsCard({ entries, onAdd, intake, onEdit, guidance, openAll = false }) {
  const [forced, setForced] = useState(openAll) // arrived from a goal day dot: every meal open for now, without changing what the person chose
  const [open, setOpen] = useState(null) // the food whose details are showing
  const [choices, setChoices] = useState(() => readChoices()) // explicit choices only: collapsed unless the person opened it
  const seen = useRef(null) // { meal: Set of entry ids } from the last render
  const shown = (c, key) => forced || isOpen(c, key)
  const toggle = (key) => { setChoices((c) => writeChoices({ ...c, [key]: !shown(c, key) })); setForced(false) }

  // An entry added to a collapsed meal opens it, so the person sees what was added. Only when the old entries are all still
  // there (an add), not when the day changes or something is deleted.
  useEffect(() => {
    const now = Object.fromEntries(MEALS.map((m) => [m.key, new Set(entries.filter((e) => (e.meal || "snack") === m.key).map((e) => e.id))]))
    const before = seen.current
    seen.current = now
    if (!before) return
    const grew = MEALS.filter((m) => now[m.key].size > before[m.key].size && [...before[m.key]].every((id) => now[m.key].has(id)))
    setChoices((c) => {
      const closed = grew.filter((m) => !isOpen(c, m.key))
      return closed.length ? writeChoices({ ...c, ...Object.fromEntries(closed.map((m) => [m.key, true])) }) : c
    })
  }, [entries])
  return (
    <ListCard>
      {MEALS.map((m, i) => {
        const Icon = MEAL_ICONS[m.key]
        const items = entries.filter((e) => (e.meal || "snack") === m.key)
        const total = items.reduce((s, e) => s + kcal(e), 0)
        const isCollapsed = !shown(choices, m.key) && items.length > 0
        const listId = `meal-list-${m.key}`
        return (
          <ListRow key={m.key} first={i === 0}>
            <div className="flex items-center gap-2">
              {items.length === 0 ? (
                // Nothing to expand: a plain header, no chevron, no toggle.
                <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2">
                  <span className="w-[18px] shrink-0" aria-hidden />
                  <Icon size={18} aria-hidden className="shrink-0 text-blue-600 dark:text-blue-400" />
                  <span className="font-semibold">{m.label}</span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">· Nothing yet</span>
                </div>
              ) : (
                <button type="button" onClick={() => toggle(m.key)} aria-expanded={!isCollapsed} aria-controls={listId}
                  aria-label={`${m.label}, ${isCollapsed ? "collapsed" : "expanded"}`}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl text-left active:bg-white/60 dark:active:bg-gray-900/40">
                  <ChevronDown size={18} aria-hidden className={`shrink-0 text-gray-500 transition-transform motion-reduce:transition-none dark:text-gray-400 ${isCollapsed ? "-rotate-90" : ""}`} />
                  <Icon size={18} aria-hidden className="shrink-0 text-blue-600 dark:text-blue-400" />
                  <span className="font-semibold">{m.label}</span>
                  {total > 0 && <span className="text-sm text-gray-500 dark:text-gray-400">· {total} kcal</span>}
                  <span className="truncate text-sm text-gray-500 dark:text-gray-400">· {countText(items.length)}</span>
                </button>
              )}
              <AddButton ariaLabel={`Add to ${m.label}`} onClick={() => onAdd(m.key)} />
            </div>
            {items.length > 0 && (
              <div id={listId} aria-hidden={isCollapsed} hidden={isCollapsed}>
              <ul className="mt-2 space-y-1.5">
                {items.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => setOpen(e)} aria-label={`Details of ${displayLabel(e.dish)}`}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white/60 p-1.5 text-left active:bg-white dark:bg-gray-900/40 dark:active:bg-gray-900/70">
                    <Thumb entry={e} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{displayLabel(e.dish)}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        P {Math.round(e.nutrition?.protein || 0)}g · C {Math.round(e.nutrition?.carbs || 0)}g · F {Math.round(e.nutrition?.fat || 0)}g
                      </span>
                      <FoodFlags entry={e} guidance={guidance} />
                    </span>
                    <span className="pr-2 text-sm font-semibold">{kcal(e)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              </div>
            )}
          </ListRow>
        )
      })}
      <FoodDetailSheet entry={open} intake={intake} onClose={() => setOpen(null)} onEdit={onEdit && ((e) => { setOpen(null); onEdit(e) })} />
    </ListCard>
  )
}
