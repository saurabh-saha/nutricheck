import { useState, useEffect, useMemo, useRef } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import Layout from '../components/Layout'
import { cleanDishLabel } from '../utils/units'
import { handleAddEntry, getTodayDate, defaultMealForNow, getRecentDishes, refreshTrackerState, computeSummary, getDefaultIntake, streakOf } from '../utils/nutritionTracker'
import { useExerciseDay } from '../utils/useExerciseDay'
import { getFavorites, addFavorite, removeFavorite } from '../utils/favorites'
import { useIntake } from '../context/ProfileContext'
import { toast } from '../hooks/use-toast'
import { landingSearchFrom } from '../utils/landingSearch'
import DishInput from '../components/DishInput'
import DateChip from '../components/DateChip'
import DayCard from '../components/DayCard'
import NutritionResult from '../components/NutritionResult'
import MuscleProgress from '../components/MuscleProgress'
import PartSheet from '../components/PartSheet'
import { useHowTo } from '../hooks/useHowTo'
import AddExerciseDialog from '../components/AddExerciseDialog'
import { currentPlan } from '../utils/currentPlan'
import { remainingSets } from '../utils/planDisplay'
import { partWeek, groupLogs } from '../utils/workoutStats'
import { PARTS, plannedVolume } from '../utils/gymPlan'
import WeightNudge from '../components/WeightNudge'
import MealIdeas from '../components/MealIdeas'
import WaterCard from '../components/WaterCard'
import MeditationCard from '../components/MeditationCard'
import { DayCardSkeleton, MuscleProgressSkeleton } from '../components/skeletons'
import { loadProfile } from '../utils/profile'
import { auth } from "../utils/firebaseConfig";
import { track } from "../utils/track";

// Home: "What did you eat?" first, then how the day is going.
export default function CalorieFinder() {
  const [result, setResult] = useState(null)
  const [added, setAdded] = useState(null) // meal the dish was just added to
  const [selectedDate, setSelectedDate] = useState(getTodayDate())
  const [history, setHistory] = useState([])
  const [historyLoaded, setHistoryLoaded] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const [favorites, setFavorites] = useState([])
  const [profile, setProfile] = useState(null)
  const [meal, setMeal] = useState(defaultMealForNow)
  const inputRef = useRef(null)
  const resultRef = useRef(null)
  const { recommendedIntake, intakeLoaded } = useIntake()
  const intake = recommendedIntake || getDefaultIntake()
  // ?q=... from a campaign link searches straight away; otherwise start empty.
  const landing = useMemo(() => landingSearchFrom(window.location.search), [])

  useEffect(() => {
    if (landing) track("landing_search", { search_term: landing.dish, quantity: landing.quantity, unit: landing.unit })
    // Guests read from this device; signed-in users from their account.
    const unsubscribe = onAuthStateChanged(auth, () => {
      refreshTrackerState({ setHistory })
        .catch((err) => console.error("Couldn't load your log:", err))
        .finally(() => setHistoryLoaded(true))
      getFavorites().then(setFavorites).catch(() => {})
      loadProfile().then(setProfile).catch(() => {})
    })
    return () => unsubscribe()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const recent = useMemo(() => getRecentDishes(history), [history])
  const dayEntries = useMemo(() => history.filter((e) => e.date === selectedDate), [history, selectedDate])
  const daySummary = useMemo(() => computeSummary(dayEntries), [dayEntries])
  const streak = useMemo(() => streakOf(history), [history])

  const { loaded: exerciseLoaded, burned, exercises, dayExercises, weightKg, profile: gymProfile, added: addExercise } = useExerciseDay({ date: selectedDate })
  const { plan, weekLabel } = useMemo(() => currentPlan(gymProfile, exercises), [gymProfile, exercises])
  const partsWeek = useMemo(() => partWeek(exercises, PARTS), [exercises])
  const volumes = useMemo(() => plannedVolume(plan), [plan])
  const dayCards = useMemo(() => groupLogs(dayExercises), [dayExercises])
  // Exercise from Home: tap a body part in the week list, add sets for the day picked above, or add any other exercise.
  const [partOpen, setPartOpen] = useState(null)
  const [exOpen, setExOpen] = useState(false)
  const [exPrefill, setExPrefill] = useState(null)
  const [exGroup, setExGroup] = useState(null)
  const openExercise = (category = null, p = null) => {
    setPartOpen(null)
    setExGroup(category)
    setExPrefill(p ? { ...p, nonce: Date.now() } : null)
    setExOpen(true)
  }
  const partPlanned = useMemo(() => {
    const seen = new Set()
    return (plan?.sessions ?? []).flatMap((sess) => sess.exercises).filter((e) => e.part === partOpen && !seen.has(e.id) && seen.add(e.id))
  }, [plan, partOpen])
  // How-to for the exercises in the body-part sheet (form cues and clips).
  const howTo = useHowTo(partPlanned.map((e) => e.id).concat(dayCards.map((c) => c.exerciseId)))
  const dayLabel = selectedDate === getTodayDate() ? 'today' : new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

  const scrollToResult = () =>
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50)

  // Starting a new search puts away the "Added" card from the last food.
  const dismissAdded = () => { if (added) { setResult(null); setAdded(null) } }

  // Picking a dish (or changing its amount) shows its breakdown.
  const handlePreview = (p) => {
    if (!p) return
    setResult(p.nutrition)
    setAdded(null)
    scrollToResult()
  }

  // Tapping "Snack" on the day card: what you type next goes to snack.
  const pickMeal = (key) => {
    setMeal(key)
    inputRef.current?.focus()
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  // Tapping a meal idea: it's ready to add, for that meal and today.
  const pickIdea = (idea) => {
    setMeal(idea.meal)
    setSelectedDate(getTodayDate())
    setPrefill({
      item: { name: idea.name, baseQuantity: idea.quantity, baseUnit: idea.unit, nutrition: idea.nutrition },
      quantity: idea.quantity, unit: idea.unit, nonce: Date.now(),
    })
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleToggleFavorite = async (item, isFavorite) => {
    try {
      if (isFavorite) await removeFavorite(item.dish)
      else await addFavorite({ ...item, dish: cleanDishLabel(item.dish) })
      setFavorites(await getFavorites())
    } catch (err) {
      console.error("Favourite update failed:", err)
      toast({ title: "Couldn't update favourites", variant: "destructive" })
    }
  }

  // "Add to dinner · 310 kcal": log it for the chosen day, straight from the home page.
  const handleAddFromHome = (dish, quantity, unit, nutrition, photos, date, meal, thumb, extras) => {
    const label = cleanDishLabel(`${quantity} ${unit} of ${dish}`)
    setResult(nutrition)
    handleAddEntry({
      dish, quantity, unit, nutrition, photos, thumb, extras, meal,
      selectedDate: date,
      setHistory,
      onSuccess: () => {
        setAdded(meal)
        toast({ title: date === getTodayDate() ? '✅ Added to today' : '✅ Added', description: label })
        scrollToResult()
      },
      onError: () => toast({ title: "Couldn't add that", description: 'Please try again.', variant: 'destructive' }),
    })
  }

  // A search that named several foods: each is its own entry, one toast for all.
  const handleAddMany = async (entries, date, meal) => {
    let added = 0
    for (const entry of entries) {
      await handleAddEntry({
        ...entry, photos: [], meal, selectedDate: date, setHistory,
        onSuccess: () => { added += 1 },
      })
    }
    if (!added) {
      toast({ title: "Couldn't add those", description: 'Please try again.', variant: 'destructive' })
      return
    }
    const sum = (key) => entries.reduce((t, e) => t + (Number(e.nutrition?.[key]) || 0), 0)
    setResult(Object.fromEntries(['calories', 'protein', 'carbs', 'fat', 'fiber'].map((k) => [k, sum(k)])))
    setAdded(meal)
    toast({
      title: date === getTodayDate() ? `✅ ${added} foods added to today` : `✅ ${added} foods added`,
      description: entries.map((e) => e.dish).join(', '),
    })
    scrollToResult()
  }

  return (
    <Layout>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">What did you eat?</h1>
        <DateChip value={selectedDate} onChange={setSelectedDate} />
      </div>

      <DishInput
        tracking
        compact
        selectedDate={selectedDate}
        quickAdd={{ favorites, recent, onToggleFavorite: handleToggleFavorite }}
        initial={landing}
        onPreview={handlePreview}
        onInteract={dismissAdded}
        onSelect={handleAddFromHome}
        onSelectMany={handleAddMany}
        onClose={() => {}}
        meal={meal}
        onMealChange={setMeal}
        inputRef={inputRef}
        prefill={prefill}
      />

      <div ref={resultRef}>
        <NutritionResult result={result} added={added} onDismiss={() => { setResult(null); setAdded(null) }} />
      </div>

      {selectedDate === getTodayDate() && (
        <MealIdeas history={history} loaded={historyLoaded} intake={intake} onPick={pickIdea} />
      )}

      {/* The day's numbers need the log, the exercise and the saved goal: hold the card's place until all three are in. */}
      {historyLoaded && exerciseLoaded && intakeLoaded ? (
        <DayCard
          date={selectedDate}
          entries={dayEntries}
          summary={daySummary}
          intake={intake}
          hasGoal={Boolean(recommendedIntake)}
          streak={streak}
          activeMeal={meal}
          onPickMeal={pickMeal}
          burned={burned}
        />
      ) : <DayCardSkeleton />}

      <WaterCard date={selectedDate} />

      <MeditationCard />

      {!exerciseLoaded && <MuscleProgressSkeleton />}

      {plan && (
        <MuscleProgress plan={plan} week={partsWeek} volumes={volumes} filter="all" weekLabel={weekLabel}
          hint="Tap a body part to add sets" onFilter={(p) => setPartOpen(p === 'all' ? null : p)} />
      )}

      <PartSheet
        part={partOpen}
        dayLabel={dayLabel}
        weekSets={partOpen && plan ? `${partsWeek[partOpen]?.sets ?? 0} of ${plan.weeklySets[partOpen] ?? 0} sets this week` : ''}
        exercises={partPlanned.map((e) => ({ ...e, hasVideo: howTo.has(e.id) }))}
        cards={dayCards}
        onOpen={(ex, done) => openExercise(ex.part, { exerciseId: ex.id, sets: remainingSets(ex, done) })}
        onHowTo={(ex) => howTo.open({ ...ex, hasVideo: undefined })}
        onAddOther={() => openExercise(partOpen)}
        onClose={() => setPartOpen(null)}
      />

      <AddExerciseDialog
        open={exOpen}
        onOpenChange={setExOpen}
        date={selectedDate}
        weightKg={weightKg}
        prefill={exPrefill}
        category={exGroup}
        entries={exercises}
        onAdded={addExercise}
        onHowTo={howTo.open}
      />

      {howTo.sheet}

      <WeightNudge profile={profile} />
    </Layout>
  )
}
