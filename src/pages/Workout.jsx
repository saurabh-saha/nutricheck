import { useMemo, useState } from "react"
import { Plus } from "lucide-react"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import { KpiStrip, MuscleStrip, ExerciseFeed } from "../components/WorkoutToday"
import MuscleProgress from "../components/MuscleProgress"
import TodayPlan from "../components/TodayPlan"
import { WorkoutWeekChart, ExerciseProgress } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { Link } from "react-router-dom"
import { toast } from "../hooks/use-toast"
import { getTodayDate } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"
import { logExercise } from "../utils/exerciseTracker"
import { caloriesBurned, exerciseById } from "../utils/exercises"
import { plannedVolume } from "../utils/gymPlan"
import { currentPlan } from "../utils/currentPlan"
import { dayTotals, workoutDaysInWeek, groupLogs, muscleWeek, partWeek, dayStreak, sessionName, recordsBroken } from "../utils/workoutStats"

const GROUPS = ["chest", "back", "shoulders", "arms", "legs", "glutes"]

// Workout: like Track, for the gym. The day's numbers, the week by muscle, then the exercises done.
export default function Workout() {
  const [date, setDate] = useState(getTodayDate())
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const [group, setGroup] = useState(null)
  const [filter, setFilter] = useState("all")
  const { profile, exercises, dayExercises, weightKg, added } = useExerciseDay({ date })

  // The plan from the profile (as you edited it, or the suggestion): it feeds the week-by-body-part tracker.
  const { plan, weekLabel } = useMemo(() => currentPlan(profile, exercises), [profile, exercises])
  const partsWeek = useMemo(() => partWeek(exercises, GROUPS), [exercises])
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

  // "+ Set" on a planned exercise: the next planned set, logged now. No weight known yet: open the sheet to type it.
  const planSet = async (ex, done) => {
    const def = exerciseById(ex.id)
    if (!def) return
    const i = Math.min(done, ex.setsDetail.length - 1) // sets past the plan repeat the last one
    const t = ex.setsDetail[i]
    if (t.kg === null) {
      const rest = ex.setsDetail.slice(Math.min(done, ex.setsDetail.length - 1))
      openSheet(ex.part, { exerciseId: ex.id, sets: rest.map((x) => ({ reps: x.reps, kg: 0 })) })
      return
    }
    const amount = { sets: [{ reps: t.reps, kg: t.kg || 0 }] }
    setLocked((l) => l ?? todayIndex) // stay on this workout once started (Upper A and B can share exercises)
    try {
      const saved = await logExercise({ exerciseId: def.id, name: def.name, category: def.category, kind: "reps", amount, calories: caloriesBurned(def, amount, weightKg), date })
      const rec = recordsBroken(exercises, saved)
      added(saved)
      toast({ title: rec.heaviest || rec.e1rm ? "🏆 New personal best!" : `Set ${done + 1} logged`, description: `${def.name} · ${t.reps} × ${t.kg ? `${t.kg} kg` : "BW"}` })
    } catch (err) {
      console.error("Couldn't add set:", err)
      toast({ title: "Couldn't add that", description: "Please try again.", variant: "destructive" })
    }
  }
  // Tapping a planned exercise's name opens the sheet with what is left of it filled in.
  const openPlanned = (ex, done) => {
    const rest = ex.setsDetail.slice(Math.min(done, ex.setsDetail.length - 1))
    openSheet(ex.part, { exerciseId: ex.id, sets: rest.map((x) => ({ reps: x.reps, kg: x.kg || 0 })) })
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

        {isToday && plan?.sessions.length > 0 && (
          <TodayPlan key={todayIndex} session={plan.sessions[todayIndex]} cards={cards} onQuickSet={planSet} onOpen={openPlanned} />
        )}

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
