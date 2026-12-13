import { useEffect, useMemo, useState } from "react"
import { useAuthState } from "react-firebase-hooks/auth"
import { onAuthStateChanged } from "firebase/auth"
import { Check, Minus, Pencil, Plus, Search, Trash2, X } from "lucide-react"
import Layout from "./Layout"
import GuestBanner from "./GuestBanner"
import DayChip from "./DayChip"
import { Skeleton } from "./ui/skeleton"
import { HistorySkeleton } from "./skeletons"
import ExerciseIcon from "./ExerciseIcon"
import { getTodayDate } from "../utils/nutritionTracker"
import { auth } from "../utils/firebaseConfig"
import { fuzzyScore } from "../utils/fuzzy"
import { loadProfile } from "../utils/profile"
import { getExerciseEntries, updateExercise, deleteExercise } from "../utils/exerciseTracker"
import { loadCustomExercises } from "../utils/customExercise"
import { CATEGORIES, INTENSITIES, DEFAULT_WEIGHT_KG, caloriesBurned, describeAmount, exerciseById, setsOf } from "../utils/exercises"
import { groupLogs } from "../utils/workoutStats"
import AreaBadge from "./AreaBadge";

const PAGE_SIZE = 50
const labelOf = (key) => CATEGORIES.find((c) => c.key === key)?.label ?? key
const formatDay = (date) => {
  const d = new Date(`${date}T00:00:00`)
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })
}
const inputClass = "w-full rounded border bg-white px-2 py-1 text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"

// What a card holds as an `amount`, whatever its kind.
const amountOf = (card) => (card.kind === "reps" ? { sets: card.sets.map((s) => ({ ...s })) } : { ...(card.entry.amount || {}) })
const summary = (card) => describeAmount(exerciseById(card.exerciseId) ?? { kind: card.kind }, amountOf(card))

function EditCard({ card, onCancel, onSave, saving }) {
  const [date, setDate] = useState(card.date)
  const [amount, setAmount] = useState(() => amountOf(card))
  const patch = (p) => setAmount((a) => ({ ...a, ...p }))
  const sets = card.kind === "reps" ? setsOf(amount) : []
  const setSet = (i, p) => patch({ sets: sets.map((x, j) => (j === i ? { ...x, ...p } : x)) })
  const num = (v, max) => Math.min(max, Math.max(0, Number(v) || 0))

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (date > getTodayDate()) return; onSave({ date, amount }) }} className="space-y-3 rounded bg-gray-50 p-3 dark:bg-gray-800/60">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{card.name}</span>
        <label className="text-xs text-gray-500 dark:text-gray-400">
          Date <input type="date" className={`${inputClass} w-40`} value={date} max={getTodayDate()} onChange={(e) => setDate(e.target.value)} required />
          {date > getTodayDate() && <span role="alert" className="ml-1 text-rose-600">Pick today or an earlier day.</span>}
        </label>
      </div>

      {card.kind === "reps" && (
        <div className="space-y-2">
          <div className="grid grid-cols-[2rem_1fr_1fr_2rem] gap-2 px-1 text-xs text-gray-500"><span>Set</span><span>Reps</span><span>Weight (kg)</span><span /></div>
          {sets.map((x, i) => (
            <div key={i} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2">
              <span className="text-center text-sm font-semibold text-gray-500">{i + 1}</span>
              <input type="number" inputMode="numeric" min={1} className={inputClass} aria-label={`Set ${i + 1} reps`} value={x.reps || ""} onChange={(e) => setSet(i, { reps: Math.round(num(e.target.value, 500)) })} />
              <input type="number" inputMode="decimal" min={0} step={2.5} placeholder="body" className={inputClass} aria-label={`Set ${i + 1} weight in kg`} value={x.kg || ""} onChange={(e) => setSet(i, { kg: num(e.target.value, 500) })} />
              <button type="button" aria-label={`Remove set ${i + 1}`} disabled={sets.length < 2} onClick={() => patch({ sets: sets.filter((_, j) => j !== i) })} className="grid h-11 w-11 place-items-center rounded-full text-gray-400 disabled:opacity-30"><Minus size={16} /></button>
            </div>
          ))}
          <button type="button" onClick={() => sets.length < 20 && patch({ sets: [...sets, { ...(sets[sets.length - 1] || { reps: 10, kg: 0 }) }] })}
            className="flex w-full items-center justify-center gap-1 rounded border border-dashed border-gray-300 py-1.5 text-sm font-medium text-blue-700 dark:border-gray-600 dark:text-blue-300"><Plus size={14} /> Add set</button>
        </div>
      )}
      {card.kind === "time" && (
        <div className="flex gap-2">
          <label className="flex-1 text-xs text-gray-500 dark:text-gray-400">Minutes<input type="number" min={1} className={inputClass} value={amount.minutes ?? ""} onChange={(e) => patch({ minutes: Math.round(num(e.target.value, 600)) })} /></label>
          <label className="flex-1 text-xs text-gray-500 dark:text-gray-400">Intensity
            <select className={inputClass} value={amount.intensity || "moderate"} onChange={(e) => patch({ intensity: e.target.value })}>{INTENSITIES.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}</select>
          </label>
        </div>
      )}
      {card.kind === "distance" && <label className="block text-xs text-gray-500 dark:text-gray-400">Kilometres<input type="number" min={0.5} step={0.5} className={inputClass} value={amount.km ?? ""} onChange={(e) => patch({ km: num(e.target.value, 300) })} /></label>}
      {card.kind === "steps" && <label className="block text-xs text-gray-500 dark:text-gray-400">Steps<input type="number" min={100} step={500} className={inputClass} value={amount.steps ?? ""} onChange={(e) => patch({ steps: Math.round(num(e.target.value, 100000)) })} /></label>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={saving} className="flex items-center gap-1 rounded border border-gray-300 px-3 py-1.5 hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-700"><X size={16} /> Cancel</button>
        <button type="submit" disabled={saving} className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700 disabled:opacity-60"><Check size={16} /> {saving ? "Saving…" : "Save"}</button>
      </div>
    </form>
  )
}

/** The exercise log: every day, with edit and remove. (Food lives next to it in History.) */
export default function ExerciseHistory({ switcher }) {
  const [user, authLoading] = useAuthState(auth)
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const [day, setDay] = useState(null)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(null)
  const [weightKg, setWeightKg] = useState(DEFAULT_WEIGHT_KG)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async () => {
      setLoading(true)
      loadProfile().then((p) => Number(p?.weight) > 0 && setWeightKg(Number(p.weight))).catch(() => {})
      try {
        const list = await getExerciseEntries()
        loadCustomExercises(list)
        setEntries(list)
        setError("")
      } catch (err) {
        console.error("Failed to load exercise history:", err)
        setError("Couldn't load your exercise history. Please try again.")
      } finally {
        setLoading(false)
      }
    })
    return () => unsubscribe()
  }, [])

  // One card per exercise per day (the sets from each "+ Set" together), newest day first.
  const cards = useMemo(() => {
    const byDay = {}
    entries.forEach((e) => { (byDay[e.date] ||= []).push(e) })
    return Object.keys(byDay).sort().reverse().flatMap((d) => groupLogs(byDay[d]))
  }, [entries])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return cards.filter((c) => (!day || c.date === day) && (!q || c.date.includes(q) || fuzzyScore(q, c.name) !== null))
  }, [cards, query, day])

  const groups = useMemo(() => {
    const map = new Map()
    filtered.slice(0, visible).forEach((c) => { if (!map.has(c.date)) map.set(c.date, []); map.get(c.date).push(c) })
    return [...map.entries()]
  }, [filtered, visible])

  const handleSave = async (card, { date, amount }) => {
    const ex = exerciseById(card.exerciseId)
    const calories = ex ? caloriesBurned(ex, amount, weightKg) : card.calories
    setBusy(card.key)
    try {
      // The card's sets all go on its first log; the extra logs from "+ Set" are folded into it.
      const [first, ...rest] = card.ids
      await updateExercise(first, { amount, calories, date })
      await Promise.all(rest.map((id) => deleteExercise(id)))
      setEntries((list) => list.filter((e) => !rest.includes(e.id)).map((e) => (e.id === first ? { ...e, amount, calories, date } : e)))
      setEditing(null)
      setError("")
    } catch (err) {
      console.error("Failed to update exercise:", err)
      setError("Couldn't save that change. Please try again.")
    } finally {
      setBusy(null)
    }
  }

  const handleDelete = async (card) => {
    if (!window.confirm(`Delete "${card.name}" from ${formatDay(card.date)}? This can't be undone.`)) return
    setBusy(card.key)
    try {
      await Promise.all(card.ids.map((id) => deleteExercise(id)))
      setEntries((list) => list.filter((e) => !card.ids.includes(e.id)))
      setError("")
    } catch (err) {
      console.error("Failed to delete exercise:", err)
      setError("Couldn't delete that. Please try again.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <Layout>
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <AreaBadge area="history" />
              <h1 className="text-2xl font-bold">History</h1>
            </div>
            <DayChip value={day} onChange={(v) => { setDay(v); setVisible(PAGE_SIZE) }} />
          </div>
          <div className="mt-2 flex items-center gap-3">
            {switcher}
            {loading ? <Skeleton className="h-3 w-16" /> : <span className="text-sm text-gray-500 dark:text-gray-400">{filtered.length} {filtered.length === 1 ? "exercise" : "exercises"}</span>}
          </div>
        </div>

        {!authLoading && !user && <GuestBanner />}

        <label className="relative block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="w-full rounded border bg-white py-2 pl-9 pr-3 text-gray-800 placeholder:text-gray-500" placeholder="Search exercises or dates (e.g. 2026-11)"
            value={query} onChange={(e) => { setQuery(e.target.value); setVisible(PAGE_SIZE) }} />
        </label>

        {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">{error}</div>}

        {loading ? (
          <HistorySkeleton />
        ) : filtered.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400">
            {entries.length === 0 ? "No exercise logged yet. Add some from the Workout page." : day && !query.trim() ? "Nothing logged on this day." : "No exercises match your search."}
          </p>
        ) : (
          <>
            {groups.map(([date, dayCards]) => (
              <section key={date} className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
                <header className="flex justify-between bg-gray-100 px-3 py-2 text-sm font-medium dark:bg-gray-800">
                  <span>{formatDay(date)}</span>
                  <span className="text-gray-500 dark:text-gray-400">{Math.round(dayCards.reduce((t, c) => t + c.calories, 0))} kcal burned</span>
                </header>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {dayCards.map((card) => editing === card.key ? (
                    <EditCard key={card.key} card={card} saving={busy === card.key} onCancel={() => setEditing(null)} onSave={(v) => handleSave(card, v)} />
                  ) : (
                    <div key={card.key} className="flex items-center gap-2 p-3">
                      <ExerciseIcon id={card.exerciseId} category={card.category} size={40} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium leading-snug">{card.name}</span>
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-700 dark:text-gray-300">{labelOf(card.category)}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          {summary(card)}{card.kind === "reps" && card.volume > 0 ? ` · ${Math.round(card.volume).toLocaleString()} kg` : ""} · {Math.round(card.calories)} kcal
                        </div>
                      </div>
                      <button onClick={() => setEditing(card.key)} disabled={busy === card.key} aria-label={`Edit ${card.name}`} className="rounded p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700"><Pencil size={16} /></button>
                      <button onClick={() => handleDelete(card)} disabled={busy === card.key} aria-label={`Delete ${card.name}`} className="rounded p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-900/30"><Trash2 size={16} /></button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
            {visible < filtered.length && (
              <button onClick={() => setVisible((v) => v + PAGE_SIZE)} className="w-full rounded border border-gray-300 py-2 hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800">Show more ({filtered.length - visible} left)</button>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}
