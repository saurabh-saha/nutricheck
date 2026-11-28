import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import Layout from "../components/Layout"
import DateChip from "../components/DateChip"
import ExerciseCard from "../components/ExerciseCard"
import AddExerciseDialog from "../components/AddExerciseDialog"
import { useIntake } from "../context/ProfileContext"
import { auth } from "../utils/firebaseConfig"
import { getTodayDate, refreshTrackerState, getDefaultIntake } from "../utils/nutritionTracker"
import { useExerciseDay } from "../utils/useExerciseDay"

// Workout: log exercise for a day, and see how it evens out the food.
export default function Workout() {
  const [date, setDate] = useState(getTodayDate())
  const [history, setHistory] = useState([])
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(null)
  const { recommendedIntake } = useIntake()
  const intake = recommendedIntake || getDefaultIntake()
  const { dayExercises, burned, balance, weightKg, added, remove } = useExerciseDay({ date, history, intake })

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      refreshTrackerState({ setHistory }).catch((err) => console.error("Couldn't load your log:", err))
    })
    return () => unsubscribe()
  }, [])

  const openSheet = (p = null) => {
    setPrefill(p ? { ...p, nonce: Date.now() } : null)
    setOpen(true)
  }

  return (
    <Layout>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Workout</h1>
        <DateChip value={date} onChange={setDate} />
      </div>

      <ExerciseCard
        entries={dayExercises}
        burned={burned}
        balance={balance}
        onAdd={() => openSheet()}
        onDelete={remove}
        onPickWay={(w) => openSheet({ exerciseId: w.exercise.id, minutes: w.minutes, intensity: w.intensity })}
      />

      <AddExerciseDialog
        open={open}
        onOpenChange={setOpen}
        date={date}
        weightKg={weightKg}
        prefill={prefill}
        onAdded={added}
      />
    </Layout>
  )
}
