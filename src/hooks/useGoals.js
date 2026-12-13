import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { profileImpact } from "../utils/profileImpact";
import { useIntake } from "../context/ProfileContext";
import { auth } from "../utils/firebaseConfig";
import { loadProfile, saveProfile } from "../utils/profile";
import { plannerAnswers } from "../utils/currentPlan";
import { safetyFlags } from "../utils/nutritionHistory";
import { cleanNutrients, setTargetOverrides } from "../utils/health/targetOverrides";
import { planKeepingGoal, goalWeightRange, recommendedTargets, withCarbs, toIntake, bmiOf } from "../utils/goals";
import { waterGoalOf, suggestWater } from "../utils/waterMath";
import { inBodyRange } from "../utils/bodyRanges";
import { toast } from "./use-toast";
import { track } from "../utils/track";
import { useUnsavedWarning } from "./useUnsavedWarning";
import { saveCheckIn, checkInStatus } from "../utils/weightStore";
import { dayKey } from "../utils/weightLog";

/**
 * Everything the goal pages share: the person's details, the plan they lead to, the daily targets and the
 * water goal, loaded once and saved together. The Profile page shows the body and goal weight; the Nutrition
 * page shows the targets and water. Both use this, so a save from either keeps the other's values.
 */
export function useGoals() {
  const { recommendedIntake, setRecommendedIntake, intakeLoaded } = useIntake();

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
  const touched = useRef(false); // the person changed something that feeds the plan (until then the saved targets stand)
  const followWeight = useRef(true); // no goal weight of their own (maintaining): the goal weight is the weight, wherever it goes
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
        followWeight.current = p.goal === "maintain" || !(Number(p.goalWeight) > 0);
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
  const complete = inBodyRange("age", age) && inBodyRange("height", height) && inBodyRange("weight", weight);
  const range = complete ? goalWeightRange(profile) : null;
  const gw = range ? Math.min(range.max, Math.max(range.min, Number(goalWeight) || profile.weight)) : null;
  const kept = useMemo(() => (complete ? planKeepingGoal(profile, gw, pace, { savedGoal: rawProfile.current?.goal, savedGoalWeight: rawProfile.current?.goalWeight }) : { plan: null, reached: false }), [complete, loaded, age, sex, height, weight, activityLevel, gw, pace]); // eslint-disable-line react-hooks/exhaustive-deps
  const { plan, reached: goalReached } = kept;
  const flags = safetyFlags(profile);
  const bmi = complete ? bmiOf(height, weight) : null;
  const water = waterGoalOf({ waterGoal, weight: profile.weight });
  const waterSuggested = suggestWater(profile.weight);

  // Targets follow the plan unless the user tuned them; tuned targets still follow its calories. But only once the person
  // changes something that feeds the plan: the saved targets (from this page or from onboarding) are shown as they were saved.
  useEffect(() => {
    if (!loaded || !intakeLoaded || !plan) return;
    setTargets((t) => {
      if (!touched.current) {
        if (t) return t;
        const saved = recommendedIntake;
        if (saved?.calories > 0) return withCarbs({ calories: saved.calories, protein: saved.protein, fat: saved.fat, fiber: saved.fiber });
        return recommendedTargets(plan.calories);
      }
      return !t || !custom ? recommendedTargets(plan.calories) : withCarbs({ ...t, calories: plan.calories });
    });
  }, [loaded, intakeLoaded, plan?.calories]); // eslint-disable-line react-hooks/exhaustive-deps

  // The page shows a plan that differs from the saved goal (e.g. an older profile): offer to save it.
  useEffect(() => {
    if (loaded && targets && recommendedIntake && targets.calories !== recommendedIntake.calories) setDirty(true);
  }, [loaded, targets?.calories]); // eslint-disable-line react-hooks/exhaustive-deps

  useUnsavedWarning(dirty && complete && !saving);

  // A change to weight, height, age or sex that the person confirmed: set it and save the goals right away (once the targets have followed).
  const [pendingSave, setPendingSave] = useState(false);
  const applyProfile = (patch) => {
    touched.current = true;
    if ("weight" in patch) changeWeight(patch.weight);
    if ("height" in patch) setHeight(patch.height);
    if ("age" in patch) setAge(patch.age);
    if ("sex" in patch) setSex(patch.sex);
    setDirty(true);
    setPendingSave(true);
  };
  useEffect(() => {
    if (pendingSave && plan && targets && targets.calories === plan.calories) { setPendingSave(false); save(); }
  }, [pendingSave, targets, plan?.calories]); // eslint-disable-line react-hooks/exhaustive-deps
  // What a change would do to the derived numbers, before it is applied.
  const impactOf = (patch) => profileImpact({
    age, sex, height, weight, activityLevel, goalWeight, followWeight: followWeight.current, pace,
    savedGoal: rawProfile.current?.goal, savedGoalWeight: rawProfile.current?.goalWeight, targets, custom, waterGoal,
  }, patch);

  const edit = (fn) => (v) => { touched.current = true; fn(v); setDirty(true); };
  // Without a goal weight of their own, the goal weight moves with the weight (else a new weight reads as a goal to lose or gain).
  const changeWeight = (v) => { setWeight(v); if (followWeight.current) setGoalWeight(v); };
  const changeGoalWeight = (v) => { followWeight.current = false; setGoalWeight(v); };
  const tune = (key) => (v) => { setTargets((t) => withCarbs({ ...t, [key]: v })); setCustom(true); setDirty(true); };
  const resetTargets = () => { if (plan) { setTargets(recommendedTargets(plan.calories)); setCustom(false); setDirty(true); } };
  const setWater = (ml) => { setWaterGoal(ml); setDirty(true); };
  const resetWater = () => { setWaterGoal(null); setDirty(true); };
  const tuneNutrient = (key, v) => { setNutrients((n) => cleanNutrients({ ...n, [key]: v })); setDirty(true); };
  const resetNutrient = (key) => { setNutrients((n) => { const { [key]: _gone, ...rest } = n; return rest; }); setDirty(true); };

  const save = async () => {
    if (!complete || !targets) return;
    const weightChanged0 = String(weight) !== String(savedWeight ?? "");
    if (weightChanged0) { // F-730: weight can change once a week; the data layer refuses a new check-in inside the lock
      const st = await checkInStatus(dayKey(new Date()));
      if (!st.allowed) { toast({ title: "Weight is locked for now", description: `Next check-in on ${st.nextText}.`, variant: "destructive" }); return; }
    }
    setSaving(true);
    const weightChanged = String(weight) !== String(savedWeight ?? "");
    const updatedAt = weightChanged || !weightUpdatedAt ? new Date().toISOString() : weightUpdatedAt;
    const before = rawProfile.current || {};
    // Where the person started, so Home can say how much closer they are. A new goal weight starts a new journey from today's weight.
    const goalChanged = Number(before.goalWeight) > 0 && Number(before.goalWeight) !== gw;
    const startWeight = Number(before.startWeight) > 0 && !goalChanged ? Number(before.startWeight) : Number(before.weight) > 0 && !goalChanged ? Number(before.weight) : profile.weight;
    const data = {
      ...before, ...profile, goal: goalReached ? before.goal : plan.goal, goalWeight: gw, startWeight, pace, weightUpdatedAt: updatedAt,
      targets: { calories: targets.calories, protein: targets.protein, fat: targets.fat, fiber: targets.fiber }, customTargets: custom,
      waterGoal: waterGoal ?? null, nutrientTargets: nutrients,
    };
    try {
      const intake = toIntake(targets, nutrients);
      await saveProfile(data, intake);
      if (weightChanged) await saveCheckIn(dayKey(new Date()), Number(weight)); // F-726: a weight saved here is today's check-in (replacing today's)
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
    loaded, dirty, saving, complete, save, edit, tune, applyProfile, impactOf,
    age, setAge, sex, setSex, height, setHeight, weight, setWeight: changeWeight, weightUpdatedAt, activityLevel, setActivityLevel,
    gym, goalWeight, setGoalWeight: changeGoalWeight, goalReached, switchToMaintain: () => { touched.current = true; changeGoalWeight(Number(weight)); setDirty(true); }, pace, setPace, range, gw, plan, flags, bmi,
    targets, custom, resetTargets, profile,
    nutrients, tuneNutrient, resetNutrient,
    water, waterSuggested, waterCustom: waterGoal !== null, setWater, resetWater,
  };
}
