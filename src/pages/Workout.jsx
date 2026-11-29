import { useMemo, useState } from "react"
import { Plus } from "lucide-react"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import { KpiStrip, ExerciseFeed } from "../components/WorkoutToday"
import TodayPlan from "../components/TodayPlan"
import { WorkoutWeekChart, ExerciseProgress } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { Link } from "react-router-dom"
import { toast } from "../hooks/use-toast"
import { getTodayDate } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"
import { logExercise } from "../utils/exerciseTracker"
import { caloriesBurned, exerciseById } from "../utils/exercises"
import { useSetLogger } from "../utils/useSetLogger"
import { currentPlan } from "../utils/currentPlan"
import { dayTotals, workoutDaysInWeek, groupLogs, dayStreak, sessionName, recordsBroken } from "../utils/workoutStats"

// Workout: like Track, for the gym. The day's numbers, the week by muscle, then the exercises done.
export default function Workout() {
  const [date, setDate] = useState(getTodayDate())
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const [group, setGroup] = useState(null)
  const [part, setPart] = useState("all") // the body part the chart and lifts below show
  const { profile, exercises, dayExercises, weightKg, added } = useExerciseDay({ date })

  // The plan from the profile (as you edited it, or the suggestion): today's workout comes from it.
  const { plan } = useMemo(() => currentPlan(profile, exercises), [profile, exercises])
  // Today's workout from the plan: the one you've started, otherwise the next one not done this week.
  const [locked, setLocked] = useState(null)
  const todayIndex = useMemo(() => {
    if (!plan?.sessions.length) return 0
    if (locked !== null && locked < plan.sessions.length) return locked
    const logged = new Set(dayExercises.map((e) => e.exerciseId))
    const overlap = plan.sessions.map((sess) => sess.exercises.filter((e) => logged.has(e.id)).length)
    if (Math.max(...overlap) > 0) return overlap.indexOf(Math.max(...overlap))
    return workoutDaysInWeek(exercises.filter((e) => e.date !== getTodayDate())) % plan.sessions.length
  }, [plan, locked, dayExercises, exercises])

  const isToday = date === getTodayDate()
  const cards = useMemo(() => groupLogs(dayExercises), [dayExercises])
  const totals = useMemo(() => dayTotals(dayExercises), [dayExercises])
  const session = useMemo(() => sessionName(cards), [cards])
  const days = useMemo(() => dayStreak(exercises), [exercises])

  const openSheet = (category = null, p = null) => {
    setGroup(category)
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

  // "+ Set" on a planned exercise: the next planned set, logged now (no weight known yet: the sheet opens to type it).
  const { quickSet, rest } = useSetLogger({ date, exercises, weightKg, added })
  const planSet = (ex, done) => quickSet(ex, done, {
    needsWeight: (e, sets) => openSheet(e.part, { exerciseId: e.id, sets }),
    started: () => setLocked((l) => l ?? todayIndex), // stay on this workout once started (Upper A and B can share exercises)
  })
  // Tapping a planned exercise's name opens the sheet with what is left of it filled in.
  const openPlanned = (ex, done) => openSheet(ex.part, { exerciseId: ex.id, sets: rest(ex, done) })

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

        {isToday && plan?.sessions.length > 0 && (
          <TodayPlan key={todayIndex} session={plan.sessions[todayIndex]} cards={cards} onQuickSet={planSet} onOpen={openPlanned} />
        )}

        <ExerciseFeed cards={cards} entries={exercises} onAddSet={addSet} />

        <WorkoutWeekChart entries={exercises} selectedDate={date} onSelectDate={setDate} part={part} onPart={setPart} />

        <ExerciseProgress entries={exercises} part={part} />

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
