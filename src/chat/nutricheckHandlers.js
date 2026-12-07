// NutriCheck's own actions for the four areas: the part of the chat that is not part of the SDK.
// Each handler gets a validated entry (see ENTRIES in schema.js) and writes it through the app's existing data layer,
// the same functions the add screens use, so the chat and the pages never disagree.
import { useMemo, useRef } from "react";
import { logEntry, getTodayDate, defaultMealForNow } from "../utils/nutritionTracker";
import { logExercise } from "../utils/exerciseTracker";
import { makeCustomExercise, saveCustomExercise } from "../utils/customExercise";
import { caloriesBurned, exerciseById } from "../utils/exercises";
import { loadProfile } from "../utils/profile";
import { useWater } from "../hooks/useWater";
import { useMeditation } from "../hooks/useMeditation";
import { track } from "../utils/track";
import { fmtWater } from "../utils/waterMath";
import { auth } from "../utils/firebaseConfig";

// MET [light, moderate, hard] for workouts people name in chat; anything else gets a middle guess.
const MET = { running: [7, 9.8, 12], walking: [2.8, 3.5, 4.3], cycling: [4, 6.8, 10], swimming: [5, 7, 9.8], yoga: [2, 2.8, 3.5], "weight training": [3, 4.5, 6], hiit: [7, 9, 12], cardio: [4, 6, 8.5] };

/** Pure: the food-log fields for a nutrition entry. Grams are the unit, so the usual edit-weight screen works on it later. */
export function foodRecord(entry, meal = defaultMealForNow()) {
  const per = (v) => Math.round((v / entry.grams) * 1000) / 10;
  return {
    dish: `${entry.grams} g of ${entry.name}`,
    nutrition: { calories: entry.calories, protein: entry.protein, carbs: entry.carbs, fat: entry.fat, ...(entry.fiber != null ? { fiber: entry.fiber } : {}) },
    meal: entry.meal || meal,
    extras: { per100g: { calories: Math.round(per(entry.calories)), protein: per(entry.protein), carbs: per(entry.carbs), fat: per(entry.fat) }, unitGrams: {}, defaultUnit: "g" },
  };
}

/** Pure: the exercise-log fields for a body entry. Sets and reps use the catalogue exercise (so History shows them like any other set); timed work becomes a timed exercise. Calories come from MET and the profile's weight. */
export function workoutRecord(entry, weightKg) {
  if (Array.isArray(entry.sets)) {
    const known = entry.exerciseId && exerciseById(entry.exerciseId);
    const slug = entry.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "strength";
    const exercise = known || { id: `custom-${slug}`, name: entry.name, category: "other", kind: "reps", met: 4.5, secPerRep: 3, custom: true, defaults: { sets: 1, reps: 10 } };
    const amount = { sets: entry.sets.map((x) => ({ reps: x.reps, kg: x.kg })) };
    return { exercise, record: { exerciseId: exercise.id, name: exercise.name, category: exercise.category, kind: "reps", amount, calories: entry.calories ?? caloriesBurned(exercise, amount, weightKg), ...(known ? {} : { def: exercise }) } };
  }
  const key = entry.name.toLowerCase();
  const exercise = makeCustomExercise({ name: entry.name, category: "other", kind: "time", met: MET[key] || [3, 4.5, 6.5] });
  const amount = { minutes: entry.minutes, intensity: entry.intensity };
  return { exercise, record: { exerciseId: exercise.id, name: exercise.name, category: "other", kind: "time", amount, calories: entry.calories ?? caloriesBurned(exercise, amount, weightKg), def: exercise } };
}

/** The handlers object for ChatClient. `onSaved(domain)` lets the page refresh its tiles. Handlers always see the latest hook state. */
export function useChatHandlers({ onSaved } = {}) {
  const today = getTodayDate();
  const water = useWater(today);
  const mind = useMeditation(today);
  const live = useRef({});
  live.current = { water, mind, onSaved };

  return useMemo(() => ({
    nutrition: {
      async save(entry) {
        const rec = foodRecord(entry);
        const saved = await logEntry({ ...rec, date: getTodayDate(), imageUrl: null });
        track("chat_saved", { domain: "nutrition", signed_in: Boolean(auth.currentUser) });
        live.current.onSaved?.("nutrition");
        return saved;
      },
      describe: (e) => `Added ${e.grams} g of ${e.name} (${e.calories} kcal) to your ${(e.meal || defaultMealForNow())}.`,
      describeAll: (list) => (list.length === 1 ? `Added ${list[0].grams} g of ${list[0].name} (${list[0].calories} kcal) to your ${list[0].meal || defaultMealForNow()}.`
        : `Added ${list.length} items (${list.reduce((n, e) => n + e.calories, 0)} kcal) to your ${list[0].meal || defaultMealForNow()}: ${list.map((e) => e.name).join(", ")}.`),
    },
    mind: {
      async save(entry) {
        await live.current.mind.add(entry.minutes);
        track("chat_saved", { domain: "mind" });
        live.current.onSaved?.("mind");
      },
      describe: (e) => `Added ${e.minutes} min of ${e.kind || "meditation"}.`,
    },
    body: {
      async save(entry) {
        const profile = await loadProfile().catch(() => null);
        const { exercise, record } = workoutRecord(entry, Number(profile?.weight) || undefined);
        if (exercise.custom) saveCustomExercise(exercise);
        const saved = await logExercise({ ...record, date: getTodayDate() });
        track("chat_saved", { domain: "body" });
        live.current.onSaved?.("body");
        return saved;
      },
      describe: (e, saved) => Array.isArray(e.sets)
        ? `Added ${e.name.toLowerCase()}: ${e.sets.map((x) => (x.kg ? `${x.reps}×${x.kg}` : `${x.reps}`)).join(", ")}${e.sets.some((x) => x.kg) ? " kg" : " reps"}${saved?.calories ? `, about ${saved.calories} kcal burned` : ""}.`
        : `Added ${e.minutes} min of ${e.name.toLowerCase()}${saved?.calories ? ` (about ${saved.calories} kcal burned)` : ""}.`,
      describeAll: (list) => (list.length === 1 ? undefined : `Added ${list.length} exercises: ${list.map((e) => e.name.toLowerCase()).join(", ")}.`),
    },
    hydration: {
      async save(entry) {
        await live.current.water.add(entry.ml);
        track("chat_saved", { domain: "hydration" });
        live.current.onSaved?.("hydration");
      },
      describe: (e) => `Added ${fmtWater(e.ml)} of water.`,
    },
  }), []);
}
