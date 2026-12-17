import { useState, useEffect, useMemo } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../utils/firebaseConfig";
import { onAuthStateChanged } from "firebase/auth";
import { Plus } from 'lucide-react'
import Layout from '../components/Layout'
import { refreshTrackerState, updateEntry, deleteEntry, hasGuestEntries, getTodayDate, formatDate, computeSummary, getDefaultIntake, defaultMealForNow, streakOf } from '../utils/nutritionTracker.js'
import { toast } from "../hooks/use-toast"
import GuestBanner from "../components/GuestBanner"
import AddFoodDialog from '../components/AddFoodDialog'
import DateChip from '../components/DateChip'
import AreaMeta from '../components/AreaMeta'
import FoodEditSheet from '../components/FoodEditSheet'
import { applyEdit } from '../utils/entryScale'
import { useSelectedDay } from '../hooks/useToday'
import AreaBadge from '../components/AreaBadge'
import MissesCard from '../components/MissesCard'
import MealsCard from '../components/MealsCard'
import GoalDayBanner from '../components/GoalDayBanner'
import HealthTiles from '../components/health/HealthTiles'
import { useSupplements } from '../hooks/useSupplements'
import { estimateNow } from '../utils/health/estimateNow'
import { estimateExtrasFromGemini } from '../utils/gemini.jsx'
import { foodLink } from '../utils/health/routes'
import { useHealth } from '../hooks/useHealth'
import { effectiveIntake } from '../utils/health/targets'
import { topAcross } from '../utils/health/suggestions'
import { mealForHour } from '../utils/mealPlan'
import WeekChart from '../components/WeekChart'
import MacroSheet from '../components/MacroSheet'
import { SummarySkeleton, MealsSkeleton, WeekChartSkeleton } from '../components/skeletons'
import { useIntake } from "../context/ProfileContext"
import { landingSearchFrom } from '../utils/landingSearch'
import { track } from '../utils/track'
import { ROUTES, historyPath } from "../routes";
import { useGoalsSet } from "../hooks/useGoalsSet";

const MACROS = [
  { key: "protein", label: "Protein", bar: "bg-emerald-500" },
  { key: "carbs", label: "Carbs", bar: "bg-amber-400" },
  { key: "fat", label: "Fat", bar: "bg-rose-400" },
  { key: "fiber", label: "Fiber", bar: "bg-lime-500" },
]

// Calories left (big), then the four macros against their goals.
export function DaySummary({ summary, intake, entries = [], isDefault = false }) {
  const [openMacro, setOpenMacro] = useState(null)
  const eaten = Math.round(summary.calories || 0)
  const goal = Math.round(intake.calories)
  const left = goal - eaten
  const size = 104, stroke = 10, r = (size - stroke) / 2, c = 2 * Math.PI * r
  const pct = goal ? Math.min(eaten / goal, 1) : 0
  return (
    <section className="flex items-center gap-4 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label={`${eaten} of ${goal} kcal`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="currentColor" className="text-gray-200 dark:text-gray-700" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" stroke={left < 0 ? "#f43f5e" : "#3b82f6"}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s ease" }} />
        <text x="50%" y="47%" textAnchor="middle" className="fill-current text-xl font-bold">{Math.abs(left).toLocaleString()}</text>
        <text x="50%" y="64%" textAnchor="middle" className="fill-gray-500 text-[10px]">{left < 0 ? "kcal over" : "kcal left"}</text>
      </svg>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm"><b>{eaten.toLocaleString()}</b> <span className="text-gray-500 dark:text-gray-400">/ {goal.toLocaleString()} kcal{isDefault ? " (default)" : ""}</span></p>
        {isDefault && <p className="text-xs text-gray-500 dark:text-gray-400">No daily goal yet. <Link to={`${ROUTES.nutritionGoals}#targets`} className="font-medium text-blue-600 underline dark:text-blue-400">Set your goal</Link></p>}
        {MACROS.map((m) => {
          const v = Math.round(summary[m.key] || 0), g = Math.round(intake[m.key] || 0)
          return (
            <button key={m.key} type="button" onClick={() => setOpenMacro(m)} aria-label={`${m.label}, ${v} of ${g} g. Details`}
              className="block min-h-10 w-full text-left active:scale-[0.99]">
              <div className="flex justify-between text-xs"><span>{m.label}</span><span className="text-gray-500 dark:text-gray-400">{v} / {g} g</span></div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <div className={`h-full rounded-full ${m.bar} transition-all`} style={{ width: `${g ? Math.min(100, (v / g) * 100) : 0}%` }} />
              </div>
            </button>
          )
        })}
      </div>
      {openMacro && <MacroSheet macro={openMacro} entries={entries} goal={Math.round(intake[openMacro.key] || 0)} onClose={() => setOpenMacro(null)} />}
    </section>
  )
}

export default function NutritionTracker() {
  const [user, authLoading] = useAuthState(auth);
  const [history, setHistory] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [selectedDate, setSelectedDate] = useSelectedDay()
  const [addOpen, setAddOpen] = useState(false)
  const [addMeal, setAddMeal] = useState(defaultMealForNow)
  const [prefill, setPrefill] = useState(null)
  const [editing, setEditing] = useState(null) // the logged food being edited
  const [savingEdit, setSavingEdit] = useState(false)
  // A campaign link (/?q=paneer%20tikka&qty=2 lands here) opens the add sheet with that food searched.
  const landing = useMemo(() => landingSearchFrom(window.location.search), [])
  const [landingUsed, setLandingUsed] = useState(false)
  const { recommendedIntake, intakeLoaded } = useIntake()
  // F-720: arriving from a goal's week dot (?goal=calories&open=all): meals open, and a banner says how the day stood against that goal.
  const [params, setParams] = useSearchParams()
  const goalKey = params.get('goal')
  const dismissGoal = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('goal'); n.delete('open'); return n }, { replace: true })
  const goalsSet = useGoalsSet()
  const health = useHealth() // lab-report guidance (only read once the person has agreed to it)
  const sup = useSupplements(health.loaded && health.signedIn && health.consented && health.reports.length > 0)
  // The fibre goal can be raised by the lab report; the Goals page shows the same number and the reason.
  const intake = useMemo(() => effectiveIntake(recommendedIntake || getDefaultIntake(), health.markers).intake, [recommendedIntake, health.markers])

  useEffect(() => {
    // Works for guests (device storage) and logged-in users (Firestore).
    // On login, guest entries are moved into the account.
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      const hadGuestEntries = Boolean(u) && hasGuestEntries();
      await refreshTrackerState({ setHistory });
      setLoaded(true);
      if (hadGuestEntries && !hasGuestEntries()) {
        toast({ title: "✅ Saved to your account", description: "Entries from this device are now backed up." });
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!landing) return
    // Once per visit: StrictMode and a remount with ?q= still in the address must not count it twice
    const sentKey = 'nutricheck-landing-sent'
    if (sessionStorage.getItem(sentKey) !== window.location.search) {
      try { sessionStorage.setItem(sentKey, window.location.search) } catch { /* private mode */ }
      track('landing_search', { search_term: landing.dish, quantity: landing.quantity, unit: landing.unit })
    }
    setAddOpen(true)
  }, [landing])

  const dayEntries = useMemo(() => history.filter((e) => e.date === selectedDate), [history, selectedDate])
  const summary = useMemo(() => computeSummary(dayEntries), [dayEntries])

  // Save an edited food (amount, meal or day): the nutrition already follows the amount.
  const saveEdit = async (changes) => {
    setSavingEdit(true)
    try {
      await updateEntry(editing.id, changes)
      setHistory((list) => list.map((e) => (e.id === editing.id ? applyEdit(e, changes) : e)))
      setEditing(null)
    } catch (err) {
      console.error("Couldn't save that change:", err)
      setSavingEdit(false)
      return false // the sheet shows the reason and a Try again
    }
    setSavingEdit(false)
    return true
  }

  // Delete from the edit sheet (the sheet asked first).
  const removeEdit = async (entry) => {
    setSavingEdit(true)
    try {
      await deleteEntry(entry.id)
      setHistory((list) => list.filter((e) => e.id !== entry.id))
      setEditing(null)
    } catch (err) {
      console.error("Couldn't delete that entry:", err)
      toast({ title: "Couldn't delete that", description: "Please try again.", variant: "destructive" })
    }
    setSavingEdit(false)
  }

  const openAdd = (meal = defaultMealForNow(), fill = null) => {
    setAddMeal(meal)
    setPrefill(fill)
    setAddOpen(true)
  }
  // Foods from the lab report, in the same list as the existing easy fixes (same addFix flow, a meal for the time of day).
  const healthFixes = useMemo(() => topAcross(health.guidance.cards).map((s) => ({ ...s, addable: { ...s.fix, meal: mealForHour(new Date().getHours()) } })), [health.guidance])
  // "Estimate now" on a health tile: fill the missing sugar, saturated fat, omega-3 and vitamin D for the shown day's foods in one AI call.
  const estimateDay = async () => {
    const r = await estimateNow(dayEntries, {
      ask: estimateExtrasFromGemini,
      save: (e, nutrition) => updateEntry(e.id, { date: e.date, dish: e.dish, nutrition, meal: e.meal }),
    })
    if (r.updated.length) setHistory((list) => list.map((e) => { const u = r.updated.find((x) => x.id === e.id); return u ? { ...e, nutrition: u.nutrition } : e }))
    return r
  }
  // The same for the foods of the week shown in the chart (one AI call, at most 20 foods).
  const estimateWeek = async () => {
    const week = new Set(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return formatDate(d) }))
    const r = await estimateNow(history.filter((e) => week.has(e.date)), {
      ask: estimateExtrasFromGemini,
      save: (e, nutrition) => updateEntry(e.id, { date: e.date, dish: e.dish, nutrition, meal: e.meal }),
    })
    if (r.updated.length) setHistory((list) => list.map((e) => { const u = r.updated.find((x) => x.id === e.id); return u ? { ...e, nutrition: u.nutrition } : e }))
    return r
  }
  // A suggested fix: open the sheet ready to add it (today, to that meal).
  const addFix = (f) => {
    setSelectedDate(getTodayDate())
    openAdd(f.meal, {
      item: { name: f.name, baseQuantity: f.quantity, baseUnit: f.unit, nutrition: f.nutrition },
      quantity: f.quantity, unit: f.unit, nonce: Date.now(),
    })
  }

  // "Add" on a food suggested on the Health page arrives here with the food in the navigation state; open the add sheet ready for it.
  const location = useLocation()
  const navigate = useNavigate()
  const pending = location.state?.healthAdd
  useEffect(() => {
    if (!pending || !loaded) return
    addFix(pending)
    navigate(location.pathname, { replace: true, state: null })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, loaded])

  // "Log your first meal" at the end of the welcome arrives here with openAdd in the navigation state.
  const wantsAdd = Boolean(location.state?.openAdd)
  useEffect(() => {
    if (!wantsAdd || !loaded) return
    openAdd()
    navigate(location.pathname, { replace: true, state: null })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsAdd, loaded])

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        {!authLoading && !user && <GuestBanner />}

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2"><AreaBadge area="nutrition" /><h1 className="text-2xl font-bold">Nutrition</h1></div>
          <DateChip value={selectedDate} onChange={setSelectedDate} />
        </div>
        <div className="-mt-2"><AreaMeta streak={loaded ? streakOf(history) : null} sheet={{ name: "Nutrition", dates: history.map((e) => e.date), date: selectedDate, what: "Log at least one food each day to keep the streak.", start: "Log a food today to start a streak.", done: "logged", addLabel: "Add food", onAdd: () => openAdd(), onToday: () => setSelectedDate(getTodayDate()) }} historyTo={historyPath("nutrition", selectedDate)} goalTo={`${ROUTES.nutritionGoals}#targets`} foodTo={health.loaded && health.reports.length > 0 ? foodLink() : undefined} /></div>

        {loaded && intakeLoaded && goalKey && <GoalDayBanner goalKey={goalKey} date={selectedDate} entries={dayEntries} calories={Math.round(recommendedIntake?.calories || 0)} sex={health.person?.sex} markers={health.markers} onDismiss={dismissGoal} />}

        {loaded && intakeLoaded ? <DaySummary summary={summary} intake={intake} entries={dayEntries} isDefault={goalsSet.loaded && !goalsSet.set} /> : <SummarySkeleton />}

        {loaded && intakeLoaded && <HealthTiles health={health} entries={dayEntries} calories={intake.calories} sup={sup} onAddFix={addFix} onEstimate={estimateDay} onLogFood={() => openAdd()} />}

        <MissesCard history={history} loaded={loaded} intake={intake} onAddFix={addFix} healthFixes={healthFixes} />

        {loaded ? <MealsCard openAll={params.get('open') === 'all'} entries={dayEntries} onAdd={(meal) => openAdd(meal)} intake={intake} onEdit={setEditing} guidance={health.guidance} /> : <MealsSkeleton />}


        {loaded && intakeLoaded ? <WeekChart history={history} intake={intake} selectedDate={selectedDate} onSelectDate={setSelectedDate} extra={{ sex: health.person?.sex, markers: health.markers, supplements: sup.list, onEstimate: estimateWeek }} /> : <WeekChartSkeleton />}
      </div>

      {/* One clear way to log food, clear of the phone's bottom edge */}
      <button type="button" onClick={() => openAdd()}
        className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 rounded-full bg-blue-600 py-3.5 pl-4 pr-5 text-base font-semibold text-white shadow-xl shadow-blue-600/30 active:scale-95 sm:right-8">
        <Plus size={20} /> Add food
      </button>

      <FoodEditSheet entry={editing} saving={savingEdit} onClose={() => setEditing(null)} onSave={saveEdit} onDelete={removeEdit} />

      <AddFoodDialog
        open={addOpen}
        onOpenChange={(o) => {
          setAddOpen(o)
          if (!o) {
            setPrefill(null); setLandingUsed(true)
            // The campaign link has done its job: drop ?q= so a reload doesn't search and open the sheet again.
            if (landing) navigate(location.pathname, { replace: true })
          }
        }}
        showTrigger={false}
        date={selectedDate}
        meal={addMeal}
        onMealChange={setAddMeal}
        prefill={prefill}
        initial={landing && !landingUsed ? landing : null}
        history={history}
        setHistory={setHistory}
      />
    </Layout>
  )
}
