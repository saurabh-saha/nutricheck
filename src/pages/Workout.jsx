import { useEffect, useMemo, useState } from "react"
import { Plus } from "lucide-react"
import { onAuthStateChanged } from "firebase/auth"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import BalanceCard from "../components/BalanceCard"
import { KpiStrip, MuscleStrip, ExerciseFeed } from "../components/WorkoutToday"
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
import { buildPlan, hydratePlan, plannedVolume, planWeeks, weekIndexFor, PARTS } from "../utils/gymPlan"
import { dayTotals, groupLogs, muscleWeek, partWeek, deriveBaseWeights, dayStreak, sessionName, recordsBroken } from "../utils/workoutStats"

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

  // The plan from the profile (as you edited it, or the suggestion): it feeds the week-by-body-part tracker.
  // A two-week plan alternates its weeks, counting from the day it was made.
  const { plan, weekLabel } = useMemo(() => {
    if (!profile?.gym) return { plan: null, weekLabel: "" }
    const own = profile.gym.plan
    if (own?.sessions?.length) {
      const weeks = planWeeks(own)
      const i = weekIndexFor(own)
      return { plan: hydratePlan({ sessions: weeks[i].sessions }), weekLabel: weeks.length > 1 ? `Week ${i + 1} of ${weeks.length}` : "" }
    }
    // No saved plan: the standard split, at the weights from the log.
    const kg = deriveBaseWeights(exercises)
    return { plan: buildPlan({ perWeek: profile.workoutsPerWeek, style: "split", parts: Object.fromEntries(PARTS.map((p) => [p, { days: 1, kg: kg[p] }])) }), weekLabel: "" }
  }, [profile, exercises])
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
          {/* Same place as on Track: the right of the title */}
          <DateChip value={date} onChange={setDate} />
        </div>

        <KpiStrip totals={totals} cards={cards} entries={exercises} />

        <BalanceCard balance={balance} onPickWay={(w) => openSheet(null, { exerciseId: w.exercise.id, minutes: w.minutes, intensity: w.intensity })} />

        {plan?.sessions.length
          ? <MuscleProgress plan={plan} week={partsWeek} volumes={volumes} filter={filter} onFilter={setFilter} weekLabel={weekLabel} />
          : <MuscleStrip week={week} filter={filter} onFilter={setFilter} />}

        <ExerciseFeed cards={cards} entries={exercises} filter={filter} onAddSet={addSet} onAdd={(c) => openSheet(c)} />

        <WorkoutWeekChart entries={exercises} selectedDate={date} onSelectDate={setDate} />

        <ExerciseProgress entries={exercises} />

      </div>

      {/* One clear way to log exercise, clear of the phone's bottom edge (same place as Add food on Track) */}
      <button type="button" onClick={() => openSheet()}
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 rounded-full bg-orange-500 py-3.5 pl-4 pr-5 text-base font-semibold text-white shadow-xl shadow-orange-500/30 active:scale-95 sm:right-8">
        <Plus size={20} /> Add exercise
      </button>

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
