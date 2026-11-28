import { useEffect, useMemo, useState } from "react"
import { Plus } from "lucide-react"
import { onAuthStateChanged } from "firebase/auth"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import BalanceCard from "../components/BalanceCard"
import { KpiStrip, MuscleStrip, ExerciseFeed } from "../components/WorkoutToday"
import PlanTracker from "../components/PlanTracker"
import MuscleProgress from "../components/MuscleProgress"
import { WorkoutWeekChart, ExerciseProgress } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { Link } from "react-router-dom"
import { toast } from "../hooks/use-toast"
import { useIntake } from "../context/ProfileContext"
import { auth } from "../utils/firebaseConfig"
import { getTodayDate, refreshTrackerState, getDefaultIntake } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"
import { logExercise } from "../utils/exerciseTracker"
import { caloriesBurned, exerciseById } from "../utils/exercises"
import { buildPlan, hydratePlan, plannedVolume, mainLiftOf, PARTS } from "../utils/gymPlan"
import { dayTotals, workoutDaysInWeek, groupLogs, muscleWeek, partWeek, nextWorkingWeight, lastPlannedResult, dayStreak, sessionName, recordsBroken } from "../utils/workoutStats"

const GROUPS = ["chest", "back", "shoulders", "arms", "legs", "glutes"]

// Workout: like Track, for the gym. The day's numbers, the week by muscle, then the exercises done.
export default function Workout() {
  const [date, setDate] = useState(getTodayDate())
  const [history, setHistory] = useState([])
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const [group, setGroup] = useState(null)
  const [filter, setFilter] = useState("all")
  const { recommendedIntake } = useIntake()
  const intake = recommendedIntake || getDefaultIntake()
  const { profile, exercises, dayExercises, balance, weightKg, added } = useExerciseDay({ date, history, intake })

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      refreshTrackerState({ setHistory }).catch((err) => console.error("Couldn't load your log:", err))
    })
    return () => unsubscribe()
  }, [])

  // The plan from the profile's goals. The weight of each body part's main lift moves up 2.5 kg once a
  // finished planned session hit every set (only sessions before this day count, so a half-done one never shifts it).
  const { plan, notes } = useMemo(() => {
    if (!profile?.gym) return { plan: null, notes: {} }
    const before = exercises.filter((e) => e.date < date)
    const notes = {}
    // A plan you edited yourself is used as written; every set of an exercise goes up 2.5 kg after a clean session of it.
    if (profile.gym.plan?.sessions?.length) {
      const own = hydratePlan(profile.gym.plan)
      own.sessions.forEach((sess) => sess.exercises.forEach((e) => {
        const r = lastPlannedResult(before, e.id)
        if (!r) return
        if (r.hit) {
          e.setsDetail = e.setsDetail.map((x) => (x.kg > 0 ? { ...x, kg: x.kg + 2.5 } : x))
          e.kg = e.setsDetail[0].kg
          const top = Math.max(...e.setsDetail.map((x) => x.kg || 0))
          notes[e.id] = { kg: top, up: true }
        } else notes[e.id] = { kg: 0, up: false }
      }))
      return { plan: own, notes }
    }
    const parts = Object.fromEntries(PARTS.map((p) => {
      const mine = profile.gym.parts?.[p] || { days: 0, kg: "" }
      const main = mainLiftOf(p)?.id
      const next = main ? nextWorkingWeight(before, main) : null
      if (next) notes[main] = next
      return [p, next ? { ...mine, kg: next.kg } : mine]
    }))
    return { plan: buildPlan({ perWeek: profile.workoutsPerWeek, level: profile.gym.level, focus: profile.gym.focus, parts }), notes }
  }, [profile, exercises, date])
  const [pick, setPick] = useState(null)
  // Today's workout: the one you've started, otherwise the next one not done this week.
  const sessionIndex = useMemo(() => {
    if (!plan?.sessions.length) return 0
    if (pick !== null && pick < plan.sessions.length) return pick
    const loggedIds = new Set(dayExercises.map((e) => e.exerciseId))
    const overlap = plan.sessions.map((sess) => sess.exercises.filter((e) => loggedIds.has(e.id)).length)
    if (Math.max(...overlap) > 0) return overlap.indexOf(Math.max(...overlap))
    return workoutDaysInWeek(exercises.filter((e) => e.date !== getTodayDate())) % plan.sessions.length
  }, [plan, pick, dayExercises, exercises])
  const partsWeek = useMemo(() => partWeek(exercises, GROUPS), [exercises])
  const volumes = useMemo(() => plannedVolume(plan), [plan])

  const isToday = date === getTodayDate()
  const cards = useMemo(() => groupLogs(dayExercises), [dayExercises])
  const totals = useMemo(() => dayTotals(dayExercises), [dayExercises])
  const week = useMemo(() => muscleWeek(exercises, GROUPS), [exercises])
  const session = useMemo(() => sessionName(cards), [cards])
  const days = useMemo(() => dayStreak(exercises), [exercises])

  const openSheet = (category = null, p = null) => {
    setGroup(category ?? (filter === "all" ? null : filter))
    setPrefill(p ? { ...p, nonce: Date.now() } : null)
    setOpen(true)
  }

  // "+ Set": one more set like the last, logged straight away.
  const addSet = async (card) => {
    const ex = exerciseById(card.exerciseId)
    const lastSet = card.sets[card.sets.length - 1]
    if (!ex || !lastSet) return
    const amount = { sets: [{ ...lastSet }] }
    try {
      const saved = await logExercise({
        exerciseId: ex.id, name: ex.name, category: ex.category, kind: "reps",
        amount, calories: caloriesBurned(ex, amount, weightKg), date: card.date,
      })
      const rec = recordsBroken(exercises, saved)
      added(saved)
      toast({ title: rec.heaviest || rec.e1rm ? "🏆 New personal best!" : `Set ${card.sets.length + 1} logged`, description: `${ex.name} · ${lastSet.reps} × ${lastSet.kg ? `${lastSet.kg} kg` : "BW"}` })
    } catch (err) {
      console.error("Couldn't add set:", err)
      toast({ title: "Couldn't add that", description: "Please try again.", variant: "destructive" })
    }
  }

  // Tick a planned set: it is logged with what was typed, against its target (the target travels with it).
  const logPlanned = async (ex, i, { reps, kg }) => {
    const def = exerciseById(ex.id)
    if (!def) return
    const amount = { sets: [{ reps, kg }] }
    try {
      const saved = await logExercise({
        exerciseId: def.id, name: def.name, category: def.category, kind: "reps", amount,
        planned: [{ reps: ex.setsDetail[i].reps, kg: ex.setsDetail[i].kg || 0, i, n: ex.sets }],
        calories: caloriesBurned(def, amount, weightKg), date,
      })
      const rec = recordsBroken(exercises, saved)
      added(saved)
      setPick((p) => p ?? sessionIndex) // stay on this workout once started (Upper A and B share exercises)
      if (rec.heaviest || rec.e1rm) toast({ title: "🏆 New personal best!", description: `${def.name} · ${reps} × ${kg ? `${kg} kg` : "BW"}` })
    } catch (err) {
      console.error("Couldn't log set:", err)
      toast({ title: "Couldn't add that", description: "Please try again.", variant: "destructive" })
    }
  }

  return (
    <Layout>
      <div className="space-y-4 pb-28">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{session.title}</h1>
              {isToday && days > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">{days}d streak</span>}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">{session.subtitle || (isToday ? "Chest · Back · Shoulders · Arms · Legs" : "Nothing logged")}</p>
          </div>
          <button type="button" onClick={() => openSheet()}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 active:scale-95">
            <Plus size={16} /> Add exercise
          </button>
        </div>

        <DateChip value={date} onChange={setDate} />

        <KpiStrip totals={totals} cards={cards} entries={exercises} />

        <BalanceCard balance={balance} onPickWay={(w) => openSheet(null, { exerciseId: w.exercise.id, minutes: w.minutes, intensity: w.intensity })} />

        {isToday && (plan?.sessions.length ? (
          <section className="rounded-3xl border border-orange-200 bg-orange-50/60 p-4 dark:border-orange-900/50 dark:bg-orange-900/10">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold">Today's plan · {plan.sessions[sessionIndex].name}</h2>
              <Link to="/profile" className="text-[11px] font-medium text-blue-600 dark:text-blue-400">Edit plan</Link>
            </div>
            {plan.sessions.length > 1 && (
              <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1" role="tablist" aria-label="Workout in your plan">
                {plan.sessions.map((sess, i) => (
                  <button key={i} type="button" role="tab" aria-selected={i === sessionIndex} onClick={() => setPick(i)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${i === sessionIndex ? "bg-orange-500 text-white" : "bg-white text-gray-600 dark:bg-gray-800 dark:text-gray-300"}`}>Day {i + 1} · {sess.name}</button>
                ))}
              </div>
            )}
            <PlanTracker key={sessionIndex} session={plan.sessions[sessionIndex]} cards={cards} notes={notes} onLogSet={logPlanned} />
            <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">Type what you did and tick the set. Anything extra goes in with + Set below.</p>
          </section>
        ) : (
          <Link to="/profile" className="block rounded-2xl border border-dashed border-gray-300 p-3 text-center text-sm font-medium text-orange-600 dark:border-gray-600 dark:text-orange-400">Set your exercise goals to get a weekly plan →</Link>
        ))}

        {plan?.sessions.length
          ? <MuscleProgress plan={plan} week={partsWeek} volumes={volumes} filter={filter} onFilter={setFilter} />
          : <MuscleStrip week={week} filter={filter} onFilter={setFilter} />}

        <ExerciseFeed cards={cards} entries={exercises} filter={filter} onAddSet={addSet} onAdd={(c) => openSheet(c)} />

        <WorkoutWeekChart entries={exercises} selectedDate={date} onSelectDate={setDate} />

        <ExerciseProgress entries={exercises} />

      </div>

      <AddExerciseDialog
        open={open}
        onOpenChange={setOpen}
        date={date}
        weightKg={weightKg}
        prefill={prefill}
        category={group}
        entries={exercises}
        onAdded={added}
      />
    </Layout>
  )
}
