import { useEffect, useMemo, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "./firebaseConfig"
import { getExerciseEntries, deleteExercise } from "./exerciseTracker"
import { totalBurned, exerciseById, DEFAULT_WEIGHT_KG } from "./exercises"
import { loadProfile } from "./profile"
import { loadCustomExercises } from "./customExercise"
import { toast } from "../hooks/use-toast"

/** Exercise for one day: what was logged and what it burned (the profile gives the weight). */
export function useExerciseDay({ date }) {
  const [exercises, setExercises] = useState([])
  const [profile, setProfile] = useState(null)
  const [loaded, setLoaded] = useState(false) // the log and the profile have both arrived (so pages can show a skeleton until then)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      // Logs keep working if an exercise moves group: use the exercise's current one.
      const log = getExerciseEntries().then((list) => { loadCustomExercises(list); setExercises(list.map((e) => ({ ...e, category: exerciseById(e.exerciseId)?.category ?? e.category }))) })
      const mine = loadProfile().then(setProfile).catch(() => {})
      Promise.allSettled([log, mine]).then(() => setLoaded(true))
    })
    return () => unsubscribe()
  }, [])

  const weightKg = Number(profile?.weight) > 0 ? Number(profile.weight) : DEFAULT_WEIGHT_KG
  const dayExercises = useMemo(() => exercises.filter((e) => e.date === date), [exercises, date])
  const burned = useMemo(() => totalBurned(dayExercises), [dayExercises])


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

  return { loaded, profile, exercises, dayExercises, burned, weightKg, added, remove }
}
