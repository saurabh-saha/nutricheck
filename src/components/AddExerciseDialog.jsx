import { useEffect, useMemo, useRef, useState } from "react"
import { Check, ChevronLeft, CircleHelp, Dumbbell, Loader2, Minus, Plus, Search, Sparkles } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import { dayLabel } from "../utils/dayLabel"
import ExerciseIcon from "./ExerciseIcon"
import SetsEditor from "./SetsEditor"
import { toast } from "../hooks/use-toast"
import { fuzzyFilter } from "../utils/fuzzy"
import { groupLogs } from "../utils/workoutStats"
import { logExercise } from "../utils/exerciseTracker"
import { getTodayDate } from "../utils/nutritionTracker"
import { matchExerciseWithAI } from "../utils/gemini"
import { makeCustomExercise, saveCustomExercise } from "../utils/customExercise"
import { lastSession, recordsBroken, parseDate } from "../utils/workoutStats"
import {
  CATEGORIES, EXERCISES, INTENSITIES, DEFAULT_WEIGHT_KG,
  exerciseById, categoryLabel, caloriesBurned, describeAmount, setsOf, customExercises,
} from "../utils/exercises"

// Cardio logged by time that can also carry the distance (it is shown and kept; the calories come from the minutes).
const OPTIONAL_DISTANCE = new Set(["walk", "run", "treadmill", "cycle", "bike", "swim", "rowing", "hiking"])
const HINT = { reps: "sets × reps × kg", time: "minutes", distance: "kilometres", steps: "steps" }

// A number you can nudge with - / + or type.
function Stepper({ label, value, onChange, step = 1, min = 1, max = 99999, suffix = "", quick = [] }) {
  const set = (n) => onChange(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min)))
  const round = (n) => +n.toFixed(2)
  return (
    <div className="rounded-2xl bg-gray-100 p-3 dark:bg-gray-800">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-gray-600 dark:text-gray-300">{label}</span>
        <span className="flex items-center gap-2">
          <button type="button" aria-label={`Less ${label}`} onClick={() => set(round(value - step))}
            className="grid h-11 w-11 place-items-center rounded-full bg-white text-gray-700 shadow-sm active:scale-95 dark:bg-gray-700 dark:text-gray-100"><Minus size={16} /></button>
          <span className="flex min-w-[5.5rem] items-baseline justify-center gap-1">
            <input type="number" inputMode="decimal" aria-label={label} value={value}
              onChange={(e) => set(round(Number(e.target.value)))}
              className="w-16 bg-transparent text-center text-xl font-bold tabular-nums text-gray-900 outline-none dark:text-white" />
            {suffix && <span className="text-xs text-gray-500">{suffix}</span>}
          </span>
          <button type="button" aria-label={`More ${label}`} onClick={() => set(round(value + step))}
            className="grid h-11 w-11 place-items-center rounded-full bg-white text-gray-700 shadow-sm active:scale-95 dark:bg-gray-700 dark:text-gray-100"><Plus size={16} /></button>
        </span>
      </div>
      {quick.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => set(q)} aria-pressed={value === q}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${value === q ? "bg-blue-600 text-white" : "bg-white text-gray-600 dark:bg-gray-700 dark:text-gray-200"}`}>{q}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/** The sets already logged for the day, laid out like the editor below (same boxes) with a green tick, so they are easy to see. */
function DoneSets({ sets, day }) {
  const box = "rounded-xl bg-emerald-50 px-3 py-2 text-center text-lg font-bold tabular-nums text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100"
  return (
    <div className="rounded-2xl bg-emerald-50/60 p-3 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:ring-emerald-500/30" aria-label={`Done ${day}: ${sets.length} sets`}>
      <p className="mb-1 flex items-center gap-1.5 px-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><Check size={14} aria-hidden /> Done {day} · {sets.length} {sets.length === 1 ? "set" : "sets"}</p>
      <ul className="space-y-2">
        {sets.map((x, i) => (
          <li key={i} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2">
            <span className="text-center text-sm font-semibold text-gray-500">{i + 1}</span>
            <span className={box}>{x.reps}</span>
            <span className={box}>{x.kg ? x.kg : <span className="text-sm font-normal">body</span>}</span>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500 text-white"><Check size={16} strokeWidth={3} aria-label="Done" /></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Add exercise: pick by part of the body or by name, say how many (sets × reps,
 * minutes, km or steps), and see roughly what it burns. The sheet stays open so
 * a whole workout goes in one visit.
 * prefill: { exerciseId, minutes?, intensity?, nonce } (a suggestion that was tapped)
 */
export default function AddExerciseDialog({ open, onOpenChange, date = null, weightKg = DEFAULT_WEIGHT_KG, prefill = null, category: startCategory = null, entries = [], onAdded, onHowTo }) {
  // The day being logged is the page's chosen day, fixed when the sheet opens (no date field here). If midnight passes while it is open,
  // it still saves to the day shown in the header.
  const [selectedDate, setSelectedDate] = useState(getTodayDate())
  const [category, setCategory] = useState("all")
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState(null) // exercise id
  const [amount, setAmount] = useState({})
  const [saving, setSaving] = useState(false)
  const [ai, setAi] = useState(null) // { status: "loading" | "new" | "error", text, exercise?, message? }
  const [customTick, setCustomTick] = useState(0) // a new custom exercise was saved
  const askedFor = useRef("")
  const [lastTime, setLastTime] = useState(null) // the previous log of the picked exercise
  const [session, setSession] = useState([]) // what went in during this visit

  useEffect(() => {
    if (!open) return
    setSelectedDate(date || getTodayDate())
    setSession([])
    setCategory(startCategory || "all")
    if (!prefill) { setPicked(null); setQuery("") }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (id, overrides = {}) => {
    const ex = exerciseById(id)
    if (!ex) return
    setPicked(id)
    const base = { ...(ex.kind === "time" ? { intensity: "moderate" } : {}), ...ex.defaults, ...overrides }
    // Strength: one row per set, each with its own reps and weight (0 kg = bodyweight).
    // Start from last time, so beating it is one tap: same sets, same weights.
    const last = ex.kind === "reps" ? lastSession(entries, id) : null
    setLastTime(last)
    if (ex.kind === "reps") base.sets = last ? setsOf(last.amount) : setsOf({ sets: base.sets, reps: base.reps }).map((x) => ({ ...x, kg: 0 }))
    delete base.reps
    setAmount(base)
  }

  useEffect(() => {
    if (open && prefill?.exerciseId) {
      choose(prefill.exerciseId, { ...(prefill.minutes ? { minutes: prefill.minutes } : {}), ...(prefill.intensity ? { intensity: prefill.intensity } : {}) })
      // A planned lift: its sets, reps and weight come filled in.
      if (prefill.sets?.length) setAmount((a) => ({ ...a, sets: prefill.sets.map((x) => ({ reps: x.reps, kg: x.kg || 0 })) }))
    }
  }, [prefill?.nonce, open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Browsing the picker shows gym work: chest, back, shoulders, arms, legs. Searching looks at everything, so walking,
  // running, cycling and the rest can be found (and logged) by name without the AI.
  const list = useMemo(() => {
    const gym = [...EXERCISES.filter((e) => e.category !== "other"), ...customExercises()]
    const everything = [...EXERCISES, ...customExercises()]
    const inCategory = category === "all" ? gym : gym.filter((e) => e.category === category)
    const q = query.trim()
    return q.length >= 2 ? fuzzyFilter(q, everything, (e) => e.name) : inCategory
  }, [category, query, customTick]) // eslint-disable-line react-hooks/exhaustive-deps

  // Not in the list: ask the AI whether it's one we have under another name, or a new one.
  const askAI = async (text) => {
    askedFor.current = text.toLowerCase()
    setAi({ status: "loading", text })
    try {
      const known = [...EXERCISES, ...customExercises()].map((e) => ({ id: e.id, name: e.name }))
      const res = await matchExerciseWithAI(text, known)
      if (res.match) {
        const found = exerciseById(res.match)
        setAi(null); setQuery(""); choose(res.match)
        toast({ title: "Matched", description: `${text} → ${found?.name ?? res.match}` })
      } else {
        setAi({ status: "new", text, exercise: res.exercise })
      }
    } catch (err) {
      setAi({ status: "error", text, message: err.message })
    }
  }
  const createFromAI = () => {
    const ex = makeCustomExercise({ ...ai.exercise, name: ai.exercise.name.trim() || ai.text })
    saveCustomExercise(ex)
    setCustomTick((n) => n + 1)
    setAi(null); setQuery(""); choose(ex.id)
  }
  const editAi = (p) => setAi((a) => ({ ...a, exercise: { ...a.exercise, ...p } }))

  // Nothing matched what was typed: go and ask without needing another tap.
  useEffect(() => {
    const q = query.trim()
    if (!open || exercise || ai || q.length < 3 || list.length > 0 || askedFor.current === q.toLowerCase()) return undefined
    const t = setTimeout(() => askAI(q), 700)
    return () => clearTimeout(t)
  }, [query, list.length, open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (query.trim().length < 3) { askedFor.current = ""; setAi(null) } }, [query])

  const exercise = picked ? exerciseById(picked) : null
  // Sets of this exercise already logged for the day shown, so a tap on "3/3" shows them.
  const doneToday = useMemo(() => (exercise ? groupLogs(entries.filter((e) => e.date === selectedDate && e.exerciseId === exercise.id)).find((c) => c.kind === "reps" && c.sets.length) ?? null : null), [entries, exercise, selectedDate])
  const kcal = exercise ? caloriesBurned(exercise, amount, weightKg) : 0
  const sets = exercise?.kind === "reps" ? setsOf(amount) : []
  const liftVolume = Math.round(sets.reduce((t, x) => t + x.reps * x.kg, 0))
  const patch = (p) => setAmount((a) => ({ ...a, ...p }))

  const handleAdd = async () => {
    if (!exercise || !kcal || saving || selectedDate > getTodayDate()) return // a day ahead is planned, never logged
    setSaving(true)
    try {
      const saved = await logExercise({
        exerciseId: exercise.id, name: exercise.name, category: exercise.category,
        kind: exercise.kind, amount, calories: kcal, date: selectedDate,
        // A custom exercise carries its own numbers, so any device can read the log.
        ...(exercise.custom ? { def: exercise } : {}),
      })
      const rec = recordsBroken(entries, saved)
      onAdded?.(saved)
      setSession((s) => [...s, { id: saved.id, text: `${exercise.name} ${describeAmount(exercise, amount)}`, kcal }])
      toast({
        title: rec.heaviest ? "🏆 New personal best weight!" : rec.e1rm ? "🏆 New personal best!" : exercise.kind === "reps" ? "✅ Logged" : `🔥 ${kcal} kcal burned`,
        description: `${exercise.name} · ${describeAmount(exercise, amount)}`,
      })
      setPicked(null)
      setQuery("")
      // Opened from one exercise's sets (Workout, a body part): logging it is the whole job, so close.
      // Opened with "Add exercise": stay open to log the next one (the green "Added" summary keeps count).
      if (prefill?.exerciseId) onOpenChange(false)
    } catch (err) {
      console.error("Couldn't add exercise:", err)
      toast({ title: "Couldn't add that", description: "Please try again.", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const sessionKcal = session.reduce((t, s) => t + s.kcal, 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden grid-cols-[minmax(0,1fr)] gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <div className="flex items-center justify-between gap-3 pr-9">
            <DialogTitle className="flex items-center gap-2 text-left text-lg"><Dumbbell size={18} className="text-blue-600 dark:text-blue-400" /> Add exercise</DialogTitle>
            <p data-testid="logging-for" className="shrink-0 text-sm font-medium text-gray-600 dark:text-gray-300">Logging for {selectedDate === getTodayDate() || dayLabel(selectedDate) === "Yesterday" ? dayLabel(selectedDate).toLowerCase() : dayLabel(selectedDate)}</p>
          </div>
        </DialogHeader>

        {session.length > 0 && (
          <div className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-100">
            <p className="flex items-center gap-1.5 font-semibold"><Check size={15} /> Added · {sessionKcal} kcal burned</p>
            <p className="mt-0.5 text-xs opacity-80">{session.map((s) => s.text).join(" · ")}</p>
          </div>
        )}

        {!exercise ? (
          <>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: bench press, pull-ups, squats…" aria-label="Search exercises"
                className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-9 pr-3 text-base outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800" />
            </div>

            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" role="group" aria-label="Part of the body">
              {[{ key: "all", label: "All" }, ...CATEGORIES.filter((c) => c.key !== "other")].map((c) => (
                <button key={c.key} type="button" aria-pressed={category === c.key && query.trim().length < 2}
                  onClick={() => { setCategory(c.key); setQuery("") }}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${category === c.key && query.trim().length < 2 ? "bg-blue-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:ring-gray-700"}`}>
                  {c.label}
                </button>
              ))}
            </div>

            {ai ? (
              <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
                {ai.status === "loading" && (
                  <p className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300"><Loader2 size={16} className="animate-spin" /> Checking “{ai.text}”…</p>
                )}
                {ai.status === "error" && (
                  <>
                    <p className="text-sm text-gray-700 dark:text-gray-200">{ai.message}</p>
                    <button type="button" onClick={() => askAI(ai.text)} className="rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Try again</button>
                  </>
                )}
                {ai.status === "new" && (
                  <>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-gray-500"><Sparkles size={13} className="text-blue-600 dark:text-blue-400" /> Not in the list, so here is a new one. Fix anything that's off.</p>
                    <div className="flex items-center gap-3">
                      <ExerciseIcon id="" category={ai.exercise.category} size={44} />
                      <input value={ai.exercise.name} onChange={(e) => editAi({ name: e.target.value })} aria-label="Exercise name" maxLength={60}
                        className="min-w-0 flex-1 rounded-xl bg-gray-100 px-3 py-2 text-base font-semibold outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700" />
                    </div>
                    <div>
                      <p className="mb-1 text-xs text-gray-500">Works</p>
                      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Muscle group">
                        {[...CATEGORIES.filter((c) => c.key !== "other"), { key: "core", label: "Core" }, { key: "other", label: "Cardio & other" }].map((c) => {
                          const on = c.key === "core" ? ai.exercise.category === "other" && ai.exercise.kind === "reps" : c.key === "other" ? ai.exercise.category === "other" && ai.exercise.kind !== "reps" : ai.exercise.category === c.key
                          const pick = c.key === "core" ? { category: "other", kind: "reps", met: 3.8, secPerRep: 2.5 } : c.key === "other" ? { category: "other", kind: "time", met: [3, 4.5, 6] } : { category: c.key, ...(ai.exercise.kind === "time" && ai.exercise.category === "other" ? { kind: "reps", met: 4, secPerRep: 3 } : {}) }

                          return (
                            <button key={c.key} type="button" role="radio" aria-checked={on}
                              onClick={() => editAi(pick)}
                              className={`rounded-full px-3 py-1.5 text-sm font-medium ${on ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}`}>{c.label}</button>
                          )
                        })}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={createFromAI} className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-blue-600 px-4 py-3 font-semibold text-white active:scale-[0.98]"><Plus size={17} /> Add “{ai.exercise.name.trim() || ai.text}”</button>
                      <button type="button" onClick={() => { setAi(null); setQuery("") }} className="rounded-2xl bg-gray-100 px-4 py-3 text-sm font-medium text-gray-700 dark:bg-gray-700 dark:text-gray-200">Cancel</button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                {list.length === 0 ? (
                  <p className="rounded-2xl bg-gray-100 p-4 text-center text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-300">No match. Try another word, or pick a muscle group above.</p>
                ) : (
                  <ul className="max-h-[46dvh] divide-y divide-gray-100 overflow-y-auto rounded-2xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
                    {list.map((e) => (
                      <li key={e.id}>
                        <button type="button" onClick={() => choose(e.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-gray-50 dark:active:bg-gray-700">
                          <ExerciseIcon id={e.id} category={e.category} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-gray-900 dark:text-gray-100">{e.name}</span>
                            <span className="block text-xs text-gray-500">{categoryLabel(e.category)} · {HINT[e.kind]}</span>
                          </span>
                          {onHowTo && e.kind === "reps" && (
                            <span role="button" tabIndex={0} aria-label={`How to do ${e.name}`} title="How to do it"
                              onClick={(ev) => { ev.stopPropagation(); onHowTo({ id: e.id, name: e.name, part: e.category }) }}
                              onKeyDown={(ev) => { if (ev.key === "Enter") { ev.stopPropagation(); onHowTo({ id: e.id, name: e.name, part: e.category }) } }}
                              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-gray-400 active:bg-blue-50 dark:active:bg-blue-900/30"><CircleHelp size={16} aria-hidden /></span>
                          )}
                          <Plus size={18} className="shrink-0 text-blue-600" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {query.trim().length >= 3 && list.length > 0 && (
                  <button type="button" onClick={() => askAI(query.trim())}
                    className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-gray-300 py-3 text-sm font-semibold text-blue-600 dark:border-gray-600 dark:text-blue-400">
                    <Sparkles size={15} /> Not here? Ask AI about “{query.trim()}”
                  </button>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <button type="button" onClick={() => setPicked(null)} className="flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400">
              <ChevronLeft size={16} /> All exercises
            </button>
            <div className="flex items-center gap-3">
              <ExerciseIcon id={exercise.id} category={exercise.category} size={48} />
              <div>
                <p className="text-xl font-bold text-gray-900 dark:text-white">{exercise.name}</p>
                <p className="text-sm text-gray-500">{categoryLabel(exercise.category)}</p>
                {onHowTo && exercise.kind === "reps" && (
                  <button type="button" onClick={() => onHowTo({ id: exercise.id, name: exercise.name, part: exercise.category })} className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-300"><CircleHelp size={13} /> How to do it</button>
                )}
              </div>
            </div>

            {exercise.kind === "reps" && doneToday && <DoneSets sets={doneToday.sets} day={selectedDate === getTodayDate() ? "today" : "that day"} />}
            {exercise.kind === "reps" && lastTime && lastTime.date !== selectedDate && (
              <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-900 dark:bg-blue-900/30 dark:text-blue-100">
                Last time ({parseDate(lastTime.date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}): {describeAmount(exercise, lastTime.amount)}. Filled in below: beat it.
              </p>
            )}
            {exercise.kind === "reps" && <SetsEditor sets={sets} onChange={(next) => patch({ sets: next })} />}
            {exercise.kind === "time" && (
              <>
                {OPTIONAL_DISTANCE.has(exercise.id) && (
                  <label className="block text-sm text-gray-600 dark:text-gray-300">Distance (optional)
                    <span className="mt-1 flex items-center gap-2">
                      <input type="number" inputMode="decimal" min={0} max={300} step={0.1} value={amount.km ?? ""} aria-label="Distance in kilometres, optional"
                        onChange={(e) => { const v = Number(e.target.value); patch({ km: e.target.value === "" || !(v > 0) ? undefined : Math.min(300, v) }) }}
                        className="min-h-10 w-28 rounded-xl border border-gray-200 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900" /> km
                    </span>
                  </label>
                )}
                <Stepper label="Time" value={amount.minutes ?? 30} onChange={(v) => patch({ minutes: Math.round(v) })} step={5} max={600} suffix="min" quick={[10, 15, 20, 30, 45, 60]} />
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="radiogroup" aria-label="Intensity">
                  {INTENSITIES.map((i) => (
                    <button key={i.key} type="button" role="radio" aria-checked={amount.intensity === i.key} onClick={() => patch({ intensity: i.key })}
                      className={`rounded-lg py-2 text-sm font-medium ${amount.intensity === i.key ? "bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-600 dark:text-gray-300"}`}>{i.label}</button>
                  ))}
                </div>
              </>
            )}
            {exercise.kind === "distance" && (
              <Stepper label="Distance" value={amount.km ?? 3} onChange={(v) => patch({ km: v })} step={0.5} min={0.5} max={300} suffix="km" quick={[1, 2, 3, 5, 10]} />
            )}
            {exercise.kind === "steps" && (
              <Stepper label="Steps" value={amount.steps ?? 6000} onChange={(v) => patch({ steps: Math.round(v) })} step={500} min={100} max={100000} quick={[2000, 4000, 6000, 8000, 10000]} />
            )}

            <p className="text-xs text-gray-500 dark:text-gray-400">
              An estimate for {Math.round(weightKg)} kg, counting only the extra calories beyond what you burn at rest anyway.
            </p>

            <button type="button" onClick={handleAdd} disabled={!kcal || saving || selectedDate > getTodayDate()}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 px-4 py-3.5 text-base font-semibold text-white active:scale-[0.98] disabled:opacity-50">
              <Plus size={18} /> {exercise.kind === "reps"
                ? `Log ${sets.length} ${sets.length === 1 ? "set" : "sets"} · ${liftVolume > 0 ? `${liftVolume.toLocaleString()} kg` : `${sets.reduce((t, x) => t + x.reps, 0)} reps`}`
                : `Add · ${kcal} kcal burned`}
            </button>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
