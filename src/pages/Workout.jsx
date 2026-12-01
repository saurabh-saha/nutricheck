import { useEffect, useMemo, useState } from "react"
import { useAuthState } from "react-firebase-hooks/auth"
import { Plus } from "lucide-react"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import { WorkoutSummary, ExerciseFeed } from "../components/WorkoutToday"
import TodayPlan from "../components/TodayPlan"
import HowToSheet from "../components/HowToSheet"
import { knownVideos, checkVideos, saveForOffline } from "../utils/videos"
import { WorkoutWeekChart, ExerciseProgress } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { Link } from "react-router-dom"
import GuestBanner from "../components/GuestBanner"
import { auth } from "../utils/firebaseConfig"
import { getTodayDate } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"
import { remainingSets, daySummary } from "../utils/planDisplay"
import { currentPlan, plannerAnswers } from "../utils/currentPlan"
import { adaptToday } from "../utils/adaptToday"
import { WEEKDAYS } from "../utils/planRules"
import { workoutDaysInWeek, groupLogs, dayStreak, sessionName } from "../utils/workoutStats"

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
  const { plan, weekLabel, deload } = useMemo(() => currentPlan(profile, exercises), [profile, exercises])
  // Today's workout from the plan: the one you've started, otherwise the next one not done this week.
  const [locked, setLocked] = useState(null)
  const todayIndex = useMemo(() => {
    if (!plan?.sessions.length) return 0
    if (locked !== null && locked < plan.sessions.length) return locked
    const logged = new Set(dayExercises.map((e) => e.exerciseId))
    const overlap = plan.sessions.map((sess) => sess.exercises.filter((e) => logged.has(e.id)).length)
    if (Math.max(...overlap) > 0) return overlap.indexOf(Math.max(...overlap))
    // The plan's day for today's weekday (Mon, Thu...); on a rest day, the next one not done this week.
    const wd = WEEKDAYS[plan.sessions.length]?.indexOf(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()])
    if (wd >= 0) return wd
    return workoutDaysInWeek(exercises.filter((e) => e.date !== getTodayDate())) % plan.sessions.length
  }, [plan, locked, dayExercises, exercises])

  const isToday = date === getTodayDate()
  // Today's workout, adjusted to the week so far: fewer sets for what you already did, more for what you're behind on.
  const adapted = useMemo(() => (isToday && plan?.sessions.length
    ? adaptToday({ plan, todayIndex, entries: exercises, perDay: plannerAnswers(profile).perDay })
    : { session: null, changes: [] }), [isToday, plan, todayIndex, exercises, profile])
  // Videos: which exercises have one; today's clips are saved on the phone while there is a good connection.
  const [videos, setVideos] = useState(() => knownVideos())
  const [howTo, setHowTo] = useState(null)
  const planIds = (adapted.session?.exercises || []).map((e) => e.id).join(",")
  useEffect(() => { if (planIds) checkVideos(planIds.split(",")).then((has) => setVideos((v) => new Set([...v, ...has].filter((id) => has.has(id) || !planIds.split(",").includes(id))))) }, [planIds])
  const todaySession = useMemo(() => adapted.session && { ...adapted.session, exercises: adapted.session.exercises.map((e) => ({ ...e, hasVideo: videos.has(e.id) })) }, [adapted, videos])
  const todayIds = (todaySession?.exercises || []).filter((e) => e.hasVideo).map((e) => e.id).join(",")
  useEffect(() => { if (todayIds) saveForOffline(todayIds.split(",")) }, [todayIds])
  const planName = todaySession ? plan.sessions[todayIndex].name : null // today's workout names the page
  const cards = useMemo(() => groupLogs(dayExercises), [dayExercises])
  // The day's sets against today's planned workout (just what was logged when there is no plan, or on another day).
  const summary = useMemo(() => daySummary(todaySession, cards), [todaySession, cards])
  const session = useMemo(() => sessionName(cards), [cards])
  const days = useMemo(() => dayStreak(exercises), [exercises])

  const openSheet = (category = null, p = null) => {
    setGroup(category)
    setPrefill(p ? { ...p, nonce: Date.now() } : null)
    setOpen(true)
  }

  // "+ Set" on a logged exercise: open the add sheet on it with one more set like the last, so the weight can be typed.
  const addSet = (card) => {
    const last = card.sets[card.sets.length - 1]
    openSheet(card.category, { exerciseId: card.exerciseId, sets: [{ reps: last?.reps ?? 10, kg: last?.kg ?? 0 }] })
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
            {planName && (
              <p className="text-xs">
                {weekLabel && <span className={`mr-2 font-semibold ${deload ? "text-emerald-700 dark:text-emerald-300" : "text-gray-500 dark:text-gray-400"}`}>{weekLabel}</span>}
                <Link to="/planner" className="font-medium text-blue-600 dark:text-blue-400">Edit plan</Link>
              </p>
            )}
          </div>
          {/* Same place as on Track: the right of the title */}
          <DateChip value={date} onChange={setDate} />
        </div>

        <WorkoutSummary summary={summary} />

        {todaySession && todaySession.exercises.length > 0 && (
          <TodayPlan key={todayIndex} session={todaySession} cards={cards} onOpen={openPlanned} onHowTo={setHowTo} />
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

      <HowToSheet exercise={howTo} hasVideo={Boolean(howTo && videos.has(howTo.id))} onClose={() => setHowTo(null)}
        onLog={() => { const ex = howTo; setHowTo(null); openPlanned(ex, cards.find((c) => c.exerciseId === ex.id)?.sets.length ?? 0) }} />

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
