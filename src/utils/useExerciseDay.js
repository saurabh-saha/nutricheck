import { useEffect, useMemo, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "./firebaseConfig"
import { getExerciseEntries, deleteExercise } from "./exerciseTracker"
import { totalBurned, waysToBurn, exerciseById, DEFAULT_WEIGHT_KG } from "./exercises"
import { computeSummary, formatDate, getTodayDate } from "./nutritionTracker"
import { loadProfile } from "./profile"
import { loadCustomExercises } from "./customExercise"
import { toast } from "../hooks/use-toast"

const MAX_SESSION_KCAL = 500 // a big day isn't undone in one session

/**
 * Exercise for one day: what was logged, what it burned and, when today (or
 * yesterday) ran over the goal, a few ways to even it out.
 * `history` is the food log, `intake` the daily targets.
 */
export function useExerciseDay({ date, history, intake }) {
  const [exercises, setExercises] = useState([])
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      // Logs keep working if an exercise moves group: use the exercise's current one.
      getExerciseEntries().then((list) => { loadCustomExercises(list); setExercises(list.map((e) => ({ ...e, category: exerciseById(e.exerciseId)?.category ?? e.category }))) })
      loadProfile().then(setProfile).catch(() => {})
    })
    return () => unsubscribe()
  }, [])

  const weightKg = Number(profile?.weight) > 0 ? Number(profile.weight) : DEFAULT_WEIGHT_KG
  const dayExercises = useMemo(() => exercises.filter((e) => e.date === date), [exercises, date])
  const burned = useMemo(() => totalBurned(dayExercises), [dayExercises])

  const balance = useMemo(() => {
    if (date !== getTodayDate()) return null
    const net = (d) => {
      const food = history.filter((e) => e.date === d)
      if (!food.length) return null
      return computeSummary(food).calories - totalBurned(exercises.filter((e) => e.date === d)) - intake.calories
    }
    const y = new Date(); y.setDate(y.getDate() - 1)
    const today = net(date)
    // Exercise done today works off yesterday's overshoot too.
    const yesterday = net(formatDate(y)) - totalBurned(exercises.filter((e) => e.date === date))
    const [over, when] = today > 100 ? [today, "today"] : yesterday > 150 ? [yesterday, "yesterday"] : [0, null]
    const target = Math.min(over, MAX_SESSION_KCAL)
    return over ? { over, target, when, ways: waysToBurn(target, weightKg) } : null
  }, [history, exercises, date, intake.calories, weightKg])

  const added = (entry) => setExercises((list) => [entry, ...list])
  const remove = async (id) => {
    try {
      await deleteExercise(id)
      setExercises((list) => list.filter((e) => e.id !== id))
    } catch (err) {
      console.error("Couldn't remove exercise:", err)
      toast({ title: "Couldn't remove that", variant: "destructive" })
    }
  }

  return { profile, exercises, dayExercises, burned, balance, weightKg, added, remove }
}
