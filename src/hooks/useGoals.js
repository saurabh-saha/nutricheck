import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { useIntake } from "../context/ProfileContext";
import { auth } from "../utils/firebaseConfig";
import { loadProfile, saveProfile } from "../utils/profile";
import { plannerAnswers } from "../utils/currentPlan";
import { safetyFlags } from "../utils/nutritionHistory";
import { cleanNutrients, setTargetOverrides } from "../utils/health/targetOverrides";
import { planFor, goalWeightRange, recommendedTargets, withCarbs, toIntake, bmiOf } from "../utils/goals";
import { waterGoalOf, suggestWater } from "../utils/waterMath";
import { toast } from "./use-toast";
import { track } from "../utils/track";

/**
 * Everything the goal pages share: the person's details, the plan they lead to, the daily targets and the
 * water goal, loaded once and saved together. The Profile page shows the body and goal weight; the Nutrition
 * page shows the targets and water. Both use this, so a save from either keeps the other's values.
 */
export function useGoals() {
  const { recommendedIntake, setRecommendedIntake } = useIntake();

  const [loaded, setLoaded] = useState(false);
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("female");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [savedWeight, setSavedWeight] = useState(null);
  const [weightUpdatedAt, setWeightUpdatedAt] = useState(null);
  const [activityLevel, setActivityLevel] = useState(1.375);
  const [gym, setGym] = useState(null); // the Gym Planner's answers, for the link card
  const rawProfile = useRef(null); // the profile as loaded: saving keeps what the goal pages don't edit (the gym plan)
  const [goalWeight, setGoalWeight] = useState("");
  const [pace, setPace] = useState("steady");
  const [targets, setTargets] = useState(null); // { calories, protein, fat, fiber, carbs }
  const [custom, setCustom] = useState(false);
  const [nutrients, setNutrients] = useState({}); // the person's own sugar / saturated fat / omega-3 / vitamin and mineral targets (only the edited ones)
  const [waterGoal, setWaterGoal] = useState(null); // ml; null = follow the weight
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async () => {
      const p = await loadProfile();
      rawProfile.current = p || null;
      if (p) {
        setAge(p.age ?? ""); setSex(p.sex || "female"); setHeight(p.height ?? ""); setWeight(p.weight ?? "");
        setSavedWeight(p.weight ?? null); setWeightUpdatedAt(p.weightUpdatedAt || null);
        setActivityLevel(Number(p.activityLevel) || 1.375);
        setGym({ ...plannerAnswers(p), has: Boolean(p.gym?.plan?.sessions?.length), set: Number.isInteger(p.workoutsPerWeek) });
        const gw = p.goalWeight ?? (p.goal === "lose" ? Number(p.weight) - 5 : p.goal === "gain" ? Number(p.weight) + 3 : p.weight);
        setGoalWeight(gw ?? "");
        setPace(p.pace || "steady");
        if (p.targets) { setTargets(withCarbs(p.targets)); setCustom(Boolean(p.customTargets)); }
        setWaterGoal(Number(p.waterGoal) > 0 ? Number(p.waterGoal) : null);
        setNutrients(cleanNutrients(p.nutrientTargets));
      }
      setLoaded(true);
    });
    return () => unsubscribe();
  }, []);

  const profile = { age: Number(age), sex, height: Number(height), weight: Number(weight), activityLevel };
  const complete = profile.age >= 13 && profile.height >= 100 && profile.weight >= 20;
  const range = complete ? goalWeightRange(profile) : null;
  const gw = range ? Math.min(range.max, Math.max(range.min, Number(goalWeight) || profile.weight)) : null;
  const plan = useMemo(() => (complete ? planFor(profile, gw, pace) : null), [complete, age, sex, height, weight, activityLevel, gw, pace]); // eslint-disable-line react-hooks/exhaustive-deps
  const flags = safetyFlags(profile);
  const bmi = complete ? bmiOf(height, weight) : null;
  const water = waterGoalOf({ waterGoal, weight: profile.weight });
  const waterSuggested = suggestWater(profile.weight);

  // Targets follow the plan unless the user tuned them; tuned targets still follow its calories.
  useEffect(() => {
    if (!plan) return;
    setTargets((t) => (!t || !custom ? recommendedTargets(plan.calories) : withCarbs({ ...t, calories: plan.calories })));
  }, [plan?.calories]); // eslint-disable-line react-hooks/exhaustive-deps

  // The page shows a plan that differs from the saved goal (e.g. an older profile): offer to save it.
  useEffect(() => {
    if (loaded && targets && recommendedIntake && targets.calories !== recommendedIntake.calories) setDirty(true);
  }, [loaded, targets?.calories]); // eslint-disable-line react-hooks/exhaustive-deps

  const edit = (fn) => (v) => { fn(v); setDirty(true); };
  const tune = (key) => (v) => { setTargets((t) => withCarbs({ ...t, [key]: v })); setCustom(true); setDirty(true); };
  const resetTargets = () => { if (plan) { setTargets(recommendedTargets(plan.calories)); setCustom(false); setDirty(true); } };
  const setWater = (ml) => { setWaterGoal(ml); setDirty(true); };
  const resetWater = () => { setWaterGoal(null); setDirty(true); };
  const tuneNutrient = (key, v) => { setNutrients((n) => cleanNutrients({ ...n, [key]: v })); setDirty(true); };
  const resetNutrient = (key) => { setNutrients((n) => { const { [key]: _gone, ...rest } = n; return rest; }); setDirty(true); };

  const save = async () => {
    if (!complete || !targets) return;
    setSaving(true);
    const weightChanged = String(weight) !== String(savedWeight ?? "");
    const updatedAt = weightChanged || !weightUpdatedAt ? new Date().toISOString() : weightUpdatedAt;
    const before = rawProfile.current || {};
    // Where the person started, so Home can say how much closer they are. A new goal weight starts a new journey from today's weight.
    const goalChanged = Number(before.goalWeight) > 0 && Number(before.goalWeight) !== gw;
    const startWeight = Number(before.startWeight) > 0 && !goalChanged ? Number(before.startWeight) : Number(before.weight) > 0 && !goalChanged ? Number(before.weight) : profile.weight;
    const data = {
      ...before, ...profile, goal: plan.goal, goalWeight: gw, startWeight, pace, weightUpdatedAt: updatedAt,
      targets: { calories: targets.calories, protein: targets.protein, fat: targets.fat, fiber: targets.fiber }, customTargets: custom,
      waterGoal: waterGoal ?? null, nutrientTargets: nutrients,
    };
    try {
      const intake = toIntake(targets, nutrients);
      await saveProfile(data, intake);
      setTargetOverrides(nutrients); // Nutrition reads the same edited numbers straight away
      setRecommendedIntake(intake);
      track("goal_set", { from: "profile", goal: plan.goal, custom_targets: custom });
      rawProfile.current = data;
      setSavedWeight(weight); setWeightUpdatedAt(updatedAt); setDirty(false);
      toast({ title: "✅ Goals saved", description: `${targets.calories} kcal · ${targets.protein} g protein a day` });
    } catch (err) {
      console.error("Couldn't save profile:", err);
      toast({ title: "Couldn't save", description: "Please try again.", variant: "destructive" });
    }
    setSaving(false);
  };

  return {
    loaded, dirty, saving, complete, save, edit, tune,
    age, setAge, sex, setSex, height, setHeight, weight, setWeight, weightUpdatedAt, activityLevel, setActivityLevel,
    gym, goalWeight, setGoalWeight, pace, setPace, range, gw, plan, flags, bmi,
    targets, custom, resetTargets, profile,
    nutrients, tuneNutrient, resetNutrient,
    water, waterSuggested, waterCustom: waterGoal !== null, setWater, resetWater,
  };
}
