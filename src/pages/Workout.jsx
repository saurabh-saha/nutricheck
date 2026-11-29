import { useMemo, useState } from "react"
import { useAuthState } from "react-firebase-hooks/auth"
import { Plus } from "lucide-react"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import { KpiStrip, ExerciseFeed } from "../components/WorkoutToday"
import TodayPlan from "../components/TodayPlan"
import { WorkoutWeekChart, ExerciseProgress } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { Link } from "react-router-dom"
import GuestBanner from "../components/GuestBanner"
import { auth } from "../utils/firebaseConfig"
import { toast } from "../hooks/use-toast"
import { getTodayDate } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"
import { logExercise } from "../utils/exerciseTracker"
import { caloriesBurned, exerciseById } from "../utils/exercises"
import { remainingSets, doneSets } from "../utils/planDisplay"
import { currentPlan } from "../utils/currentPlan"
import { dayTotals, workoutDaysInWeek, groupLogs, dayStreak, sessionName, recordsBroken } from "../utils/workoutStats"

// Workout: like Track, for the gym. The day's numbers, the week by muscle, then the exercises done.
export default function Workout() {
  const [user, authLoading] = useAuthState(auth)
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
  const planName = isToday && plan?.sessions.length ? plan.sessions[todayIndex].name : null // today's workout names the page
  const cards = useMemo(() => groupLogs(dayExercises), [dayExercises])
  const totals = useMemo(() => dayTotals(dayExercises), [dayExercises])
  // Sets still to do in today's planned workout (null without a plan, or on another day).
  const remaining = useMemo(() => {
    if (!isToday || !plan?.sessions.length) return null
    return plan.sessions[todayIndex].exercises.reduce((t, e) => t + Math.max(0, e.sets - doneSets(e, cards)), 0)
  }, [isToday, plan, todayIndex, cards])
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

  // Tapping a planned exercise opens the add sheet with its sets filled in. Stay on this workout once started
  // (Upper A and B can share exercises).
  const openPlanned = (ex, done) => {
    setLocked((l) => l ?? todayIndex)
    openSheet(ex.part, { exerciseId: ex.id, sets: remainingSets(ex, done) })
  }

  return (
    <Layout>
      <div className="space-y-4 pb-28">
        {!authLoading && !user && <GuestBanner />}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{planName ?? session.title}</h1>
              {isToday && days > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">{days}d streak</span>}
            </div>
            {planName && <Link to="/profile" className="text-xs font-medium text-blue-600 dark:text-blue-400">Edit plan</Link>}
          </div>
          {/* Same place as on Track: the right of the title */}
          <DateChip value={date} onChange={setDate} />
        </div>

        <KpiStrip totals={totals} remaining={remaining} />

        {isToday && plan?.sessions.length > 0 && (
          <TodayPlan key={todayIndex} session={plan.sessions[todayIndex]} cards={cards} onOpen={openPlanned} />
        )}

        <ExerciseFeed cards={cards} onAddSet={addSet} onAddPart={(part) => openSheet(part)} />

        <WorkoutWeekChart entries={exercises} selectedDate={date} onSelectDate={setDate} part={part} onPart={setPart} />

        <ExerciseProgress entries={exercises} part={part} />

      </div>

      {/* One clear way to log exercise, clear of the phone's bottom edge (same place as Add food on Track) */}
      <button type="button" onClick={() => openSheet()}
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 rounded-full bg-blue-600 py-3.5 pl-4 pr-5 text-base font-semibold text-white shadow-xl shadow-blue-600/30 active:scale-95 sm:right-8">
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
