import { useEffect, useMemo, useState } from "react"
import { Plus } from "lucide-react"
import { onAuthStateChanged } from "firebase/auth"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import BalanceCard from "../components/BalanceCard"
import { KpiStrip, MuscleStrip, ExerciseFeed, RestTimer, WeeklyGoal } from "../components/WorkoutToday"
import { WorkoutWeekChart, WorkoutCalendar, ExerciseProgress } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { toast } from "../hooks/use-toast"
import { useIntake } from "../context/ProfileContext"
import { auth } from "../utils/firebaseConfig"
import { getTodayDate, refreshTrackerState, getDefaultIntake } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"
import { logExercise } from "../utils/exerciseTracker"
import { caloriesBurned, exerciseById } from "../utils/exercises"
import { dayTotals, groupLogs, muscleWeek, dayStreak, sessionName, workoutDaysInWeek, weekStreak, recordsBroken } from "../utils/workoutStats"

const GOAL_KEY = "nutricheck-workouts-per-week"
const GROUPS = ["chest", "back", "shoulders", "arms", "legs"]
const readGoal = () => {
  try { const n = Number(localStorage.getItem(GOAL_KEY)); return n >= 1 && n <= 7 ? n : 3 } catch { return 3 }
}

// Workout: like Track, for the gym. The day's numbers, the week by muscle, then the exercises done.
export default function Workout() {
  const [date, setDate] = useState(getTodayDate())
  const [history, setHistory] = useState([])
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const [group, setGroup] = useState(null)
  const [filter, setFilter] = useState("all")
  const [goal, setGoal] = useState(readGoal)
  const [rest, setRest] = useState(0)
  const { recommendedIntake } = useIntake()
  const intake = recommendedIntake || getDefaultIntake()
  const { exercises, dayExercises, balance, weightKg, added, remove } = useExerciseDay({ date, history, intake })

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      refreshTrackerState({ setHistory }).catch((err) => console.error("Couldn't load your log:", err))
    })
    return () => unsubscribe()
  }, [])

  const isToday = date === getTodayDate()
  const cards = useMemo(() => groupLogs(dayExercises), [dayExercises])
  const totals = useMemo(() => dayTotals(dayExercises), [dayExercises])
  const week = useMemo(() => muscleWeek(exercises, GROUPS), [exercises])
  const session = useMemo(() => sessionName(cards), [cards])
  const days = useMemo(() => dayStreak(exercises), [exercises])
  const weekDays = useMemo(() => workoutDaysInWeek(exercises), [exercises])
  const weeks = useMemo(() => weekStreak(exercises, goal), [exercises, goal])
  const changeGoal = (n) => {
    setGoal(n)
    try { localStorage.setItem(GOAL_KEY, String(n)) } catch { /* private mode: the target just won't stick */ }
  }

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
      setRest(Date.now())
      toast({ title: rec.heaviest || rec.e1rm ? "🏆 New personal best!" : `Set ${card.sets.length + 1} logged`, description: `${ex.name} · ${lastSet.reps} × ${lastSet.kg ? `${lastSet.kg} kg` : "BW"}` })
    } catch (err) {
      console.error("Couldn't add set:", err)
      toast({ title: "Couldn't add that", description: "Please try again.", variant: "destructive" })
    }
  }

  const removeCard = (card) => card.ids.forEach((id) => remove(id))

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

        <MuscleStrip week={week} filter={filter} onFilter={setFilter} />

        <ExerciseFeed cards={cards} entries={exercises} filter={filter} onAddSet={addSet} onRemove={removeCard} onAdd={(c) => openSheet(c)} />

        <WorkoutWeekChart entries={exercises} selectedDate={date} onSelectDate={setDate} />

        <WeeklyGoal weekDays={weekDays} goal={goal} onGoal={changeGoal} streak={weeks} />

        <ExerciseProgress entries={exercises} />

        <WorkoutCalendar entries={exercises} selectedDate={date} onSelectDate={(d) => { setDate(d); window.scrollTo({ top: 0, behavior: "smooth" }) }} />
      </div>

      <RestTimer nonce={rest} />

      <AddExerciseDialog
        open={open}
        onOpenChange={setOpen}
        date={date}
        weightKg={weightKg}
        prefill={prefill}
        category={group}
        entries={exercises}
        onAdded={(e) => { added(e); if (e.kind === "reps") setRest(Date.now()) }}
      />
    </Layout>
  )
}
