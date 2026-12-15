import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAuthState } from "react-firebase-hooks/auth"
import { Plus, CalendarClock, Undo2 } from "lucide-react"
import Layout from "../components/Layout"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog"
import DateChip from "../components/DateChip"
import AreaMeta, { pill } from "../components/AreaMeta"
import AreaBadge from "../components/AreaBadge"
import { WorkoutSummary, ExerciseFeed } from "../components/WorkoutToday"
import TodayPlan from "../components/TodayPlan"
import { useHowTo } from "../hooks/useHowTo"
import { WorkoutWeekChart } from "../components/WorkoutInsights"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { Link, useSearchParams } from "react-router-dom"
import GuestBanner from "../components/GuestBanner"
import { Skeleton } from "../components/ui/skeleton"
import { SummarySkeleton, ExerciseListSkeleton, WeekChartSkeleton } from "../components/skeletons"
import { auth } from "../utils/firebaseConfig"
import { getTodayDate } from "../utils/nutritionTracker"
import { useSelectedDay } from "../hooks/useToday"
import { useExerciseDay } from "../utils/useExerciseDay"
import { remainingSets, daySummary, plannedCardKeys } from "../utils/planDisplay"
import { currentPlan, plannerAnswers } from "../utils/currentPlan"
import { adaptToday } from "../utils/adaptToday"
import { loadProfile, saveProfile } from "../utils/profile"
import { defaultPlanFields } from "../utils/defaultPlan"
import { toast } from "../hooks/use-toast"
import { scheduleFor, sessionDays, shiftAfterMove, weekdayOf, mondayOf, plannedSchedule, dayOfSession, LONG_DAY } from "../utils/weekSchedule"
import { workoutDaysInWeek, groupLogs, dayStreak, sessionName, partWeek } from "../utils/workoutStats"
import { PARTS, plannedVolume } from "../utils/gymPlan"
import MuscleProgress from "../components/MuscleProgress"
import { MuscleProgressSkeleton } from "../components/skeletons"
import { ROUTES, historyPath } from "../routes";

// Workout: like Track, for the gym. The day's numbers, the week by muscle, then the exercises done.
export default function Workout() {
  const [user, authLoading] = useAuthState(auth)
  const [date, setDate] = useSelectedDay({ ahead: 28 })
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const [group, setGroup] = useState(null)
  // The body part the chart and lifts below show: kept in the URL (?part=chest, omitted for all) so a reload or Back keeps it; anything unknown is "all".
  const [searchParams, setSearchParams] = useSearchParams()
  const partParam = searchParams.get("part")
  const part = partParam && (PARTS.includes(partParam) || partParam === "core") ? partParam : "all"
  const setPart = useCallback((v) => setSearchParams((p) => { const n = new URLSearchParams(p); if (v && v !== "all") n.set("part", v); else n.delete("part"); return n }, { replace: true }), [setSearchParams])
  const { loaded, profile, exercises, dayExercises, weightKg, added } = useExerciseDay({ date })

  // The plan from the profile (as you edited it, or the suggestion): today's workout comes from it.
  const { plan, weekLabel, deload } = useMemo(() => currentPlan(profile, exercises), [profile, exercises])
  // Today's workout from the plan: the one you've started, otherwise the next one not done this week.
  const [locked, setLocked] = useState(null)
  const [note, setNote] = useState(null) // { title, text, confirm?: { label, run } }: a short popup about rescheduling
  // F-755: onboarding could not save the starting plan (offline, error): try again quietly the first time Body opens with no plan. Only for profiles that asked for one.
  const retried = useRef(false)
  useEffect(() => {
    if (!loaded || retried.current || !profile?.defaultPlanPending) return
    retried.current = true
    const fields = defaultPlanFields(profile)
    if (fields) saveProfile({ ...profile, ...fields }).catch((err) => console.error("Couldn't make the starting plan:", err))
  }, [loaded, profile])

  // Moving a workout to another day this week: the saved move (in the profile), or the one just made.
  const [moved, setMoved] = useState(undefined)
  const shift = moved !== undefined ? moved : profile?.gym?.shift || null
  const schedule = useMemo(() => scheduleFor(plan?.sessions.length || 0, shift), [plan, shift])
  const shifted = Boolean(shift && shift.week === mondayOf(new Date()) && shift.count === plan?.sessions.length)
  const todayIndex = useMemo(() => {
    if (!plan?.sessions.length) return 0
    if (locked !== null && locked < plan.sessions.length) return locked
    const logged = new Set(dayExercises.map((e) => e.exerciseId))
    const overlap = plan.sessions.map((sess) => sess.exercises.filter((e) => logged.has(e.id)).length)
    if (Math.max(...overlap) > 0) return overlap.indexOf(Math.max(...overlap))
    // The plan's day for today's weekday (Mon, Thu...), after any move this week; on a rest day, the next one not done this week.
    const wd = schedule[weekdayOf(new Date())]
    if (wd !== undefined) return wd
    return workoutDaysInWeek(exercises.filter((e) => e.date !== getTodayDate())) % plan.sessions.length
  }, [plan, locked, dayExercises, exercises, schedule])

  const isToday = date === getTodayDate()
  // A day ahead: what the plan has for that weekday (that week's sets, a lighter week included), to plan around.
  const isFuture = date > getTodayDate()
  // A day gone by: the session the plan had on that weekday that week, shown the way Today is (counters, bars, + on each row), minus today's live
  // adjustments (moved sessions, "Schedule today"). When the person ran another session than the schedule's, the one with the most exercises logged that day.
  const isPast = date < getTodayDate()
  const isOther = isFuture || isPast
  const ahead = useMemo(() => {
    if (!isOther) return null
    const when = new Date(`${date}T00:00:00`)
    const { plan: p, weekLabel: label, deload: light } = currentPlan(profile, exercises, when)
    const n = p?.sessions.length
    let wd = n ? scheduleFor(n, shift, when)[weekdayOf(when)] : undefined
    if (isPast && n) {
      const logged = new Set(dayExercises.map((e) => e.exerciseId))
      const overlap = p.sessions.map((sess) => sess.exercises.filter((e) => logged.has(e.id)).length)
      if (Math.max(...overlap) > 0) wd = overlap.indexOf(Math.max(...overlap))
    }
    const none = isPast ? null : "Nothing planned"
    return { name: wd !== undefined ? p.sessions[wd].name : n ? "Rest day" : none, session: wd !== undefined ? p.sessions[wd] : null, weekLabel: label, deload: light }
  }, [isOther, isPast, date, profile, exercises, shift, dayExercises])
  const dayShort = new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })
  // Today's workout, adjusted to the week so far: fewer sets for what you already did, more for what you're behind on.
  // Moved away from today (and nothing logged): a rest day, not the next workout.
  const restMoved = isToday && shifted && schedule[weekdayOf(new Date())] === undefined && dayExercises.length === 0
  const adapted = useMemo(() => (isToday && !restMoved && plan?.sessions.length
    ? adaptToday({ plan, todayIndex, entries: exercises, perDay: plannerAnswers(profile).perDay, override: profile?.gym?.todayOverride || null, daysOverride: shifted ? sessionDays(schedule, plan.sessions.length) : null })
    : { session: null, changes: [] }), [isToday, restMoved, plan, todayIndex, exercises, profile, shifted, schedule])
  // How-to (form cues and clips): from today's list, the logged exercises and the add sheet.
  const openPlannedRef = { current: null }
  const planIds = ((isOther ? ahead?.session : adapted.session)?.exercises || []).map((e) => e.id)
  const loggedIds = dayExercises.map((e) => e.exerciseId)
  const howTo = useHowTo([...planIds, ...loggedIds], (ex) => openPlannedRef.current?.(ex))
  const shownSession = isOther ? ahead?.session : adapted.session
  const todaySession = useMemo(() => shownSession && { ...shownSession, exercises: shownSession.exercises.map((e) => ({ ...e, hasVideo: howTo.has(e.id) })) }, [shownSession, howTo])
  const planName = isOther ? ahead?.name : restMoved ? "Rest day" : todaySession ? plan.sessions[todayIndex].name : null // the workout names the page
  const cards = useMemo(() => groupLogs(dayExercises), [dayExercises])
  // The day's sets against today's planned workout (just what was logged when there is no plan, or on another day).
  const summary = useMemo(() => daySummary(todaySession, cards), [todaySession, cards])
  const session = useMemo(() => sessionName(cards), [cards])
  // Exercises from today's plan show their sets on the plan rows; the list below is only for the rest.
  const otherCards = useMemo(() => { const shown = plannedCardKeys(shownSession, cards); return cards.filter((c) => !shown.has(c.key)) }, [shownSession, cards])
  const days = useMemo(() => dayStreak(exercises), [exercises])
  // The week by body part (sets done of planned), the same list as on Home.
  const partsWeek = useMemo(() => partWeek(exercises, PARTS), [exercises])
  const volumes = useMemo(() => (plan ? plannedVolume(plan) : {}), [plan])

  const openSheet = (category = null, p = null) => {
    if (isFuture) return // a day ahead is for planning: nothing can be logged on it (the Back/Chest rows would otherwise open the sheet)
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
    if (isToday) setLocked((l) => l ?? todayIndex)
    openSheet(ex.part, { exerciseId: ex.id, sets: remainingSets(ex, done) })
  }

  // "Can't go today": today's workout moves to tomorrow, and the ones after it move a day later (past Sunday is missed).
  const saveMove = async (next) => {
    setMoved(next)
    try {
      const p = (await loadProfile()) || {}
      await saveProfile({ ...p, gym: { ...(p.gym || {}), shift: next } })
    } catch (err) {
      console.error("Couldn't save the move:", err)
      toast({ title: "Couldn't save that", description: "It's changed on this screen only.", variant: "destructive" })
    }
  }
  // Tomorrow's weekday, spelled out ("Thursday"); on a Sunday there is no tomorrow in this week.
  const tomorrowLong = () => { const t = new Date(); t.setDate(t.getDate() + 1); return t.toLocaleDateString(undefined, { weekday: "long" }) }
  const moveToTomorrow = () => {
    const today = new Date()
    if (weekdayOf(today) === "Sun") { setNote({ title: "Can't train today?", text: "Not possible." }); return }
    const next = shiftAfterMove({ sessionCount: plan.sessions.length, shift: shifted ? shift : null, fromDay: weekdayOf(today), today })
    const newlyMissed = next.missed.filter((i) => !shifted || !(shift?.missed || []).includes(i))
    saveMove(next)
    setLocked(null)
    // The page itself shows the move (Rest day); a popup only when something no longer fits the week.
    if (newlyMissed.length) setNote({ title: `Moved to ${tomorrowLong()}`, text: `${newlyMissed.map((i) => plan.sessions[i].name).join(", ")} won't fit this week: missed.` })
  }
  const explainReschedule = () => setNote(weekdayOf(new Date()) === "Sun"
    ? { title: "Can't train today?", text: "Not possible." }
    : { title: "Can't train today?", text: `Moves today's session to ${tomorrowLong()}.` })
  // Where today's own session went (to say "moves Thursday back to today").
  const movedTo = () => {
    const own = plannedSchedule(plan?.sessions.length || 0)[weekdayOf(new Date())]
    const day = own === undefined ? null : dayOfSession(schedule, own)
    return day ? LONG_DAY[day] : null
  }
  // The pills open the explanation with the action in it (so there is no separate info button in the row).
  const askReschedule = () => { if (weekdayOf(new Date()) === "Sun") { explainReschedule(); return } setNote({ title: "Can't train today?", text: `Moves today's session to ${tomorrowLong()}.`, confirm: { label: "Reschedule", run: moveToTomorrow } }) }
  const askUndo = () => setNote({ title: "Want to train today?", text: movedTo() ? `Moves ${movedTo()} back to today.` : "Moves it back to today.", confirm: { label: "Schedule today", run: undoMove } })
  const undoMove = () => { saveMove(null); setLocked(null) }
  const missedNames = shifted ? (shift.missed || []).map((i) => plan.sessions[i]?.name).filter(Boolean) : []
  const canMove = isToday && !restMoved && Boolean(plan) && schedule[weekdayOf(new Date())] !== undefined && dayExercises.length === 0

  openPlannedRef.current = (ex) => openPlanned(ex, cards.find((c) => c.exerciseId === ex.id)?.sets.length ?? 0)

  return (
    <Layout>
      <div className="space-y-4 pb-28">
        {!authLoading && !user && <GuestBanner />}

        <div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <AreaBadge area="body" />
                <h1 className="text-2xl font-bold">Body</h1>
              </div>
              <DateChip value={date} onChange={setDate} ahead={28} />
            </div>
            <div className="mt-2">
              <AreaMeta streak={loaded ? days : null} sheet={{ name: "Body", dates: exercises.map((e) => e.date), date, what: "Log at least one exercise set each day to keep the streak.", start: "Log an exercise set today to start a streak.", done: "logged", addLabel: "Add exercise", onToday: () => setDate(getTodayDate()), onAdd: () => { setGroup(null); setPrefill(null); setOpen(true) } }} historyTo={historyPath("body", date)} goalTo={ROUTES.bodyGoals}>
                {planName && canMove && <button type="button" onClick={askReschedule} className={pill}><CalendarClock size={14} aria-hidden /> Reschedule</button>}
                {shifted && isToday && <button type="button" onClick={askUndo} className={pill}><Undo2 size={14} aria-hidden /> Schedule today</button>}
              </AreaMeta>
            </div>
            {loaded && !planName && session.title && <p className="mt-0.5 text-xs font-semibold text-gray-800 dark:text-gray-100">{session.title}</p>}
            {!loaded && <div className="mt-0.5 flex h-11 items-start gap-3"><Skeleton className="h-4 w-20" /><Skeleton className="h-7 w-44 rounded-full" /></div>}
            {planName && !todaySession && (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-semibold text-gray-800 dark:text-gray-100">{planName}</span>
                {(isOther ? ahead.weekLabel : weekLabel) && <span className={`mr-2 font-semibold ${(isOther ? ahead.deload : deload) ? "text-emerald-700 dark:text-emerald-300" : "text-gray-500 dark:text-gray-400"}`}>{isOther ? ahead.weekLabel : weekLabel}</span>}
              </p>
            )}
            {isToday && missedNames.length > 0 && <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">Missed this week: {missedNames.join(", ")}</p>}
          </div>
        </div>

        {loaded ? <WorkoutSummary summary={summary} past={isPast} /> : <SummarySkeleton rows={2} label="Loading today's workout" />}

        {!loaded && <ExerciseListSkeleton label="Loading today's exercises" />}

        {loaded && todaySession && todaySession.exercises.length > 0 && (
          <TodayPlan key={isOther ? date : todayIndex} session={todaySession} cards={cards} preview={isFuture}
            title={planName} dayLabel={isFuture ? "Planned" : isPast ? dayShort : "Today"} weekLabel={isOther ? ahead.weekLabel : weekLabel} deload={isOther ? ahead.deload : deload}
            onOpen={isFuture ? (ex) => howTo.open({ ...ex, hasVideo: undefined }) : openPlanned} onHowTo={howTo.open} />
        )}
        {loaded && isFuture && <p role="note" className="rounded-2xl bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-900/20 dark:text-blue-100">Planned for {new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}; you can log it on the day.</p>}
        {loaded && isFuture && !todaySession && <p className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-500 dark:bg-gray-800/70 dark:text-gray-400">No workout planned for this day.</p>}

        {loaded && isPast && todaySession && otherCards.length > 0 && <h2 className="px-1 text-base font-bold">Also logged</h2>}
        {loaded && !isFuture && (otherCards.length > 0 || cards.length === 0) && <ExerciseFeed cards={otherCards} onAddSet={addSet} onAddPart={(part) => openSheet(part)} onHowTo={howTo.open} has={howTo.has} />}

        {!loaded ? <MuscleProgressSkeleton /> : plan && (
          <MuscleProgress plan={plan} week={partsWeek} volumes={volumes} weekLabel={weekLabel}
            hint="Sets and weight done this week against the plan" />
        )}

        {loaded ? <WorkoutWeekChart entries={exercises} selectedDate={date} onSelectDate={setDate} part={part} onPart={setPart} /> : <WeekChartSkeleton chart={110} chips={4} sub />}

      </div>

      {/* One clear way to log exercise, clear of the phone's bottom edge (same place as Add food on Track) */}
      {!isFuture && <button type="button" onClick={() => openSheet()}
        className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 rounded-full bg-blue-600 py-3.5 pl-4 pr-5 text-base font-semibold text-white shadow-xl shadow-blue-600/30 active:scale-95 sm:right-8">
        <Plus size={20} /> Add exercise
      </button>}

      {howTo.sheet}

      <Dialog open={Boolean(note)} onOpenChange={(o) => { if (!o) setNote(null) }}>
        <DialogContent className="max-w-xs rounded-2xl p-5">
          <DialogHeader>
            <DialogTitle className="text-left text-lg">{note?.title}</DialogTitle>
          </DialogHeader>
          <p className="text-base text-gray-700 dark:text-gray-200">{note?.text}</p>
          {note?.confirm ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => setNote(null)} className="flex-1 rounded-xl bg-gray-100 py-2.5 font-semibold text-gray-800 active:scale-[0.98] dark:bg-gray-700 dark:text-gray-100">Not now</button>
              <button type="button" onClick={() => { const run = note.confirm.run; setNote(null); run() }} className="flex-1 rounded-xl bg-blue-600 py-2.5 font-semibold text-white active:scale-[0.98]">{note.confirm.label}</button>
            </div>
          ) : (
            <button type="button" onClick={() => setNote(null)} className="w-full rounded-xl bg-blue-600 py-2.5 font-semibold text-white active:scale-[0.98]">Got it</button>
          )}
        </DialogContent>
      </Dialog>

      <AddExerciseDialog
        open={open}
        onOpenChange={setOpen}
        date={date}
        weightKg={weightKg}
        prefill={prefill}
        category={group}
        entries={exercises}
        onAdded={added}
        onHowTo={howTo.open}
      />
    </Layout>
  )
}
