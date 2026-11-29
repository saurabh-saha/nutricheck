import { toast } from "../hooks/use-toast"
import { logExercise } from "./exerciseTracker"
import { caloriesBurned, exerciseById } from "./exercises"
import { recordsBroken } from "./workoutStats"

/**
 * "+ Set" on a planned exercise: logs the next planned set for `date` in one tap (sets past the plan repeat the last).
 * With no weight known yet there is nothing to log, so `needsWeight(ex, restOfTheSets)` is called to open the sheet.
 *   date   exercises: every logged entry   weightKg   added(entry): put the new entry in the page's list
 */
export function useSetLogger({ date, exercises, weightKg, added }) {
  const rest = (ex, done) => ex.setsDetail.slice(Math.min(done, ex.setsDetail.length - 1)).map((x) => ({ reps: x.reps, kg: x.kg || 0 }))
  const quickSet = async (ex, done, { needsWeight, started } = {}) => {
    const def = exerciseById(ex.id)
    if (!def) return
    const t = ex.setsDetail[Math.min(done, ex.setsDetail.length - 1)]
    if (t.kg === null) { needsWeight?.(ex, rest(ex, done)); return }
    const amount = { sets: [{ reps: t.reps, kg: t.kg || 0 }] }
    started?.()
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
  return { quickSet, rest }
}
