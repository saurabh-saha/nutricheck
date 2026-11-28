import { useEffect, useMemo, useState } from "react"
import { Plus } from "lucide-react"
import { onAuthStateChanged } from "firebase/auth"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import WorkoutSummary from "../components/WorkoutSummary"
import BalanceCard from "../components/BalanceCard"
import MuscleGroups from "../components/MuscleGroups"
import { WorkoutWeekChart, WorkoutCalendar, ExerciseProgress } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { useIntake } from "../context/ProfileContext"
import { auth } from "../utils/firebaseConfig"
import { getTodayDate, refreshTrackerState, getDefaultIntake } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"
import { dayTotals, workoutDaysInWeek, weekStreak } from "../utils/workoutStats"

const GOAL_KEY = "nutricheck-workouts-per-week"
const readGoal = () => {
  try { const n = Number(localStorage.getItem(GOAL_KEY)); return n >= 1 && n <= 7 ? n : 3 } catch { return 3 }
}

// Workout: like Track, for the gym. The day's totals, the week, then each muscle group to add to.
export default function Workout() {
  const [date, setDate] = useState(getTodayDate())
  const [history, setHistory] = useState([])
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const [group, setGroup] = useState(null)
  const [goal, setGoal] = useState(readGoal)
  const { recommendedIntake } = useIntake()
  const intake = recommendedIntake || getDefaultIntake()
  const { exercises, dayExercises, balance, weightKg, added, remove } = useExerciseDay({ date, history, intake })

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      refreshTrackerState({ setHistory }).catch((err) => console.error("Couldn't load your log:", err))
    })
    return () => unsubscribe()
  }, [])

  const totals = useMemo(() => dayTotals(dayExercises), [dayExercises])
  const weekDays = useMemo(() => workoutDaysInWeek(exercises), [exercises])
  const streak = useMemo(() => weekStreak(exercises, goal), [exercises, goal])
  const changeGoal = (n) => {
    setGoal(n)
    try { localStorage.setItem(GOAL_KEY, String(n)) } catch { /* private mode: the target just won't stick */ }
  }

  const openSheet = (category = null, p = null) => {
    setGroup(category)
    setPrefill(p ? { ...p, nonce: Date.now() } : null)
    setOpen(true)
  }

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{date === getTodayDate() ? "Workout" : "Workout · " + new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</h1>
          <DateChip value={date} onChange={setDate} />
        </div>

        <WorkoutSummary totals={totals} weekDays={weekDays} goal={goal} onGoal={changeGoal} streak={streak} isToday={date === getTodayDate()} />

        <BalanceCard balance={balance} onPickWay={(w) => openSheet(null, { exerciseId: w.exercise.id, minutes: w.minutes, intensity: w.intensity })} />

        <WorkoutWeekChart entries={exercises} selectedDate={date} onSelectDate={setDate} />

        <MuscleGroups entries={dayExercises} onAdd={(key) => openSheet(key)} onDelete={remove} />

        <ExerciseProgress entries={exercises} />

        <WorkoutCalendar entries={exercises} selectedDate={date} onSelectDate={(d) => { setDate(d); window.scrollTo({ top: 0, behavior: "smooth" }) }} />
      </div>

      <button type="button" onClick={() => openSheet()}
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 rounded-full bg-orange-500 py-3.5 pl-4 pr-5 text-base font-semibold text-white shadow-lg active:scale-95">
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
