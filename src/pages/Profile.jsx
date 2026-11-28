import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { Armchair, Footprints, Bike, Dumbbell, Flame, Scale, Target, RotateCcw, Info, Sparkles, Loader2 } from "lucide-react";
import Layout from "../components/Layout";
import { useIntake } from "../context/ProfileContext";
import { auth } from "../utils/firebaseConfig";
import { loadProfile, saveProfile } from "../utils/profile";
import { PARTS, LEVELS, FOCUSES, buildPlan, dehydratePlan, hydratePlan, planWeeks, withWeek } from "../utils/gymPlan";
import { suggestPlanWithAI } from "../utils/gemini";
import { getExerciseEntries } from "../utils/exerciseTracker";
import { deriveBaseWeights } from "../utils/workoutStats";
import GymPlanView from "../components/GymPlanView";
import PlanEditor from "../components/PlanEditor";
import { safetyFlags } from "../utils/nutritionHistory";
import {
  PACES, planFor, goalWeightRange, recommendedTargets, withCarbs, macroSplit, targetNotes, toIntake, daysSince, bmiOf,
} from "../utils/goals";
import { toast } from "../hooks/use-toast";
import { track } from "../utils/track";

const ACTIVITY = [
  { value: 1.2, label: "Desk", sub: "Mostly sitting", Icon: Armchair },
  { value: 1.375, label: "Light", sub: "Walks, 1–3 workouts", Icon: Footprints },
  { value: 1.55, label: "Active", sub: "3–5 workouts", Icon: Bike },
  { value: 1.725, label: "Very", sub: "6–7 workouts", Icon: Dumbbell },
  { value: 1.9, label: "Athlete", sub: "Training daily", Icon: Flame },
];

const COLORS = { protein: "bg-emerald-500", carbs: "bg-amber-400", fat: "bg-rose-400" };

const ago = (iso) => {
  const d = daysSince(iso);
  if (d === null) return "Not updated yet";
  if (d === 0) return "Updated today";
  if (d === 1) return "Updated yesterday";
  return `Updated ${d} days ago`;
};

function Card({ title, Icon, right, children, id }) {
  return (
    <section id={id} className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {Icon && <Icon size={16} />} {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function NumberTile({ label, unit, value, onChange, inputRef, hint, highlight }) {
  return (
    <label className={`block rounded-2xl bg-white p-3 dark:bg-gray-900 ${highlight ? "ring-2 ring-blue-500" : ""}`}>
      <span className="block text-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span className="mt-0.5 flex items-baseline gap-1">
        <input ref={inputRef} type="number" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)}
          className="w-full min-w-0 bg-transparent text-2xl font-bold text-gray-900 focus:outline-none dark:text-white" />
        <span className="text-sm text-gray-500">{unit}</span>
      </span>
      {hint && <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-gray-400">{hint}</span>}
    </label>
  );
}

function TargetSlider({ label, value, unit, min, max, step = 1, onChange, sub, accent, dot }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="flex items-center gap-2 font-medium">
          {dot && <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />} {label}
        </span>
        <span className="text-lg font-bold">{value}<span className="text-sm font-medium text-gray-500"> {unit}</span></span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label} className={`mt-1 h-2 w-full cursor-pointer ${accent}`} />
      {sub && <p className="text-xs text-gray-500 dark:text-gray-400">{sub}</p>}
    </div>
  );
}

export default function Profile() {
  const { recommendedIntake, setRecommendedIntake } = useIntake();
  const location = useLocation();
  const focusWeight = new URLSearchParams(location.search).get("focus") === "weight";
  const weightRef = useRef(null);

  const [loaded, setLoaded] = useState(false);
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("female");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [savedWeight, setSavedWeight] = useState(null);
  const [weightUpdatedAt, setWeightUpdatedAt] = useState(null);
  const [activityLevel, setActivityLevel] = useState(1.375);
  const [workouts, setWorkouts] = useState(3); // planned workout days a week
  const [gymLevel, setGymLevel] = useState("some");
  const [gymFocus, setGymFocus] = useState("balanced");
  const [log, setLog] = useState([]); // the exercise log: the weights come from it
  const [aiPlan, setAiPlan] = useState(null); // the plan the AI made (stored shape)
  const [aiStatus, setAiStatus] = useState("idle"); // "idle" | "loading" | "error"
  const [aiError, setAiError] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [genTick, setGenTick] = useState(0); // bumped whenever the plan should be made again
  const [weekTab, setWeekTab] = useState(0);
  const [customPlan, setCustomPlan] = useState(null); // the plan after you edited it (the AI won't overwrite it)
  const [goalWeight, setGoalWeight] = useState("");
  const [pace, setPace] = useState("steady");
  const [targets, setTargets] = useState(null); // { calories, protein, fat, fiber, carbs }
  const [custom, setCustom] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async () => {
      getExerciseEntries().then(setLog).catch(() => {});
      const p = await loadProfile();
      if (p) {
        setAge(p.age ?? ""); setSex(p.sex || "female"); setHeight(p.height ?? ""); setWeight(p.weight ?? "");
        setSavedWeight(p.weight ?? null); setWeightUpdatedAt(p.weightUpdatedAt || null);
        setActivityLevel(Number(p.activityLevel) || 1.375);
        const perWeek = Number.isInteger(p.workoutsPerWeek) ? p.workoutsPerWeek : 3;
        setWorkouts(perWeek);
        setGymLevel(p.gym?.level || "some");
        setGymFocus(p.gym?.focus || "balanced");
        const saved = p.gym?.plan?.sessions?.length ? p.gym.plan : null;
        setCustomPlan(saved?.edited ? saved : null);
        setAiPlan(saved && !saved.edited ? saved : null);
        const gw = p.goalWeight ?? (p.goal === "lose" ? Number(p.weight) - 5 : p.goal === "gain" ? Number(p.weight) + 3 : p.weight);
        setGoalWeight(gw ?? "");
        setPace(p.pace || "steady");
        if (p.targets) { setTargets(withCarbs(p.targets)); setCustom(Boolean(p.customTargets)); }
      }
      setLoaded(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (loaded && focusWeight) {
      weightRef.current?.scrollIntoView({ block: "center" });
      weightRef.current?.focus();
    }
  }, [loaded, focusWeight]);

  const profile = { age: Number(age), sex, height: Number(height), weight: Number(weight), activityLevel };
  const complete = profile.age >= 13 && profile.height >= 100 && profile.weight >= 20;
  const range = complete ? goalWeightRange(profile) : null;
  const gw = range ? Math.min(range.max, Math.max(range.min, Number(goalWeight) || profile.weight)) : null;
  const plan = useMemo(() => (complete ? planFor(profile, gw, pace) : null), [complete, age, sex, height, weight, activityLevel, gw, pace]); // eslint-disable-line react-hooks/exhaustive-deps
  const flags = safetyFlags(profile);
  const bmi = complete ? bmiOf(height, weight) : null;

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

  const split = targets ? macroSplit(targets) : null;
  const notes = targets ? targetNotes(targets, profile.weight) : [];
  const w = profile.weight || 1;

  const handleSave = async () => {
    if (!complete || !targets) return;
    setSaving(true);
    const weightChanged = String(weight) !== String(savedWeight ?? "");
    const updatedAt = weightChanged || !weightUpdatedAt ? new Date().toISOString() : weightUpdatedAt;
    const data = {
      ...profile, goal: plan.goal, goalWeight: gw, pace, weightUpdatedAt: updatedAt, workoutsPerWeek: workouts,
      gym: { level: gymLevel, focus: gymFocus, plan: customPlan || aiPlan || null },
      targets: { calories: targets.calories, protein: targets.protein, fat: targets.fat, fiber: targets.fiber }, customTargets: custom,
    };
    try {
      const intake = toIntake(targets);
      await saveProfile(data, intake);
      setRecommendedIntake(intake);
      track("goal_set", { from: "profile", goal: plan.goal, custom_targets: custom });
      setSavedWeight(weight); setWeightUpdatedAt(updatedAt); setDirty(false);
      toast({ title: "✅ Goals saved", description: `${targets.calories} kcal · ${targets.protein} g protein a day` });
    } catch (err) {
      console.error("Couldn't save profile:", err);
      toast({ title: "Couldn't save", description: "Please try again.", variant: "destructive" });
    }
    setSaving(false);
  };

  // Weights come from the log: your best recent set on each body part's main lift, as a 10-rep weight.
  const baseKg = useMemo(() => deriveBaseWeights(log), [log]);
  // The plan we always have: the standard split at those weights. It shows while the AI works and if the AI is down.
  const fallbackPlan = useMemo(
    () => buildPlan({ perWeek: workouts, style: "split", parts: Object.fromEntries(PARTS.map((k) => [k, { days: 1, kg: baseKg[k] }])) }),
    [workouts, baseKg],
  );
  const aiHydrated = useMemo(() => (aiPlan ? hydratePlan({ sessions: planWeeks(aiPlan)[0].sessions }) : null), [aiPlan]);
  const shownPlan = aiHydrated?.sessions.length ? aiHydrated : fallbackPlan;

  // Editing a generated plan makes it yours; the AI won't replace it unless you ask.
  const changePlan = (plan) => {
    setCustomPlan((cur) => ({ ...(planWeeks(cur).length > 1 ? withWeek(cur, weekTab, plan.sessions) : plan), edited: true }));
    setDirty(true);
    setWorkouts(Math.min(7, Math.max(1, plan.sessions.length)));
  };

  // The AI makes the plan from the three answers plus the weights in the log. It retries by itself;
  // if it still can't, we say so and keep showing the standard split.
  const generate = async () => {
    setAiStatus("loading"); setAiError("");
    try {
      const one = await suggestPlanWithAI({
        level: gymLevel, focus: gymFocus, perWeek: workouts, weekNo: 1,
        parts: Object.fromEntries(PARTS.map((k) => [k, { days: 0, kg: baseKg[k] }])),
        current: aiPlan ? planWeeks(aiPlan)[0].sessions.map((d) => ({ name: d.name, exercises: d.exercises.map((e) => ({ id: e.id, sets: e.sets.map((x) => [x.reps, x.kg ?? 0]) })) })) : [],
      });
      setAiPlan({ sessions: one.sessions });
      setAiNote(one.note);
      setAiStatus("idle");
      setDirty(true);
    } catch (err) {
      setAiStatus("error");
      // Only the daily-limit message is worth showing as it is; anything else is "we are down".
      setAiError(err.status === 429 && err.message ? err.message : "Our planner is down right now.");
    }
  };
  // Any of the three answers changing makes a new plan (unless you edited the plan: that stays).
  const regenerate = () => setGenTick((t) => t + 1);
  useEffect(() => {
    if (!genTick || customPlan) return undefined;
    const t = setTimeout(generate, 600);
    return () => clearTimeout(t);
  }, [genTick]); // eslint-disable-line react-hooks/exhaustive-deps
  // First visit with no plan yet: make one.
  useEffect(() => { if (loaded && !aiPlan && !customPlan) regenerate(); }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const delta = complete ? Math.round((gw - profile.weight) * 10) / 10 : 0;

  return (
    <Layout>
      <div className="mx-auto max-w-md space-y-4 pb-24">
        <h1 className="text-2xl font-bold">Your goals</h1>

        {/* 1. About you */}
        <Card title="You" Icon={Scale}
          right={bmi && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-gray-900 dark:text-gray-300">BMI {bmi.toFixed(1)}</span>}>
          <div className="grid grid-cols-2 gap-2">
            <NumberTile label="Weight" unit="kg" value={weight} onChange={edit(setWeight)} inputRef={weightRef}
              hint={ago(weightUpdatedAt)} highlight={focusWeight} />
            <NumberTile label="Height" unit="cm" value={height} onChange={edit(setHeight)} />
            <NumberTile label="Age" unit="yrs" value={age} onChange={edit(setAge)} />
            <div className="rounded-2xl bg-white p-3 dark:bg-gray-900">
              <span className="block text-xs text-gray-500 dark:text-gray-400">Sex</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
                {["female", "male"].map((s) => (
                  <button key={s} type="button" onClick={() => edit(setSex)(s)}
                    className={`rounded-lg py-1.5 text-sm font-medium capitalize ${sex === s ? "bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-500"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mb-2 mt-4 text-sm font-medium">How active are you?</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {ACTIVITY.map((a) => {
              const { value, label, sub, Icon } = a;
              const on = Number(activityLevel) === value;
              return (
                <button key={value} type="button" onClick={() => edit(setActivityLevel)(value)} aria-pressed={on}
                  className={`flex w-24 shrink-0 flex-col items-center gap-1 rounded-2xl border p-2.5 text-center transition ${on
                    ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                    : "border-transparent bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>
                  <Icon size={20} />
                  <span className="text-sm font-semibold">{label}</span>
                  <span className="text-[10px] leading-tight text-gray-500 dark:text-gray-400">{sub}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {!complete && loaded && (
          <p className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-900/30 dark:text-blue-100">
            Fill in your weight, height and age to see your plan.
          </p>
        )}

        {/* 2. Goal weight */}
        {complete && plan && (
          <Card title="Goal weight" Icon={Target}>
            <div className="flex items-end justify-between">
              <div className="text-4xl font-bold">{gw}<span className="text-lg font-medium text-gray-500"> kg</span></div>
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${delta < 0 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                : delta > 0 ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300" : "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}`}>
                {delta === 0 ? "Stay here" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} kg`}
              </span>
            </div>
            <input type="range" min={range.min} max={range.max} step={0.5} value={gw}
              onChange={(e) => edit(setGoalWeight)(Number(e.target.value))} aria-label="Goal weight"
              className="mt-3 h-2 w-full cursor-pointer accent-blue-600" />
            <div className="flex justify-between text-xs text-gray-500"><span>{range.min} kg</span><span>now {profile.weight} kg</span><span>{range.max} kg</span></div>

            {plan.goal !== "maintain" && (
              <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-white p-1 dark:bg-gray-900" role="radiogroup" aria-label="Pace">
                {PACES.map((p) => (
                  <button key={p.key} type="button" role="radio" aria-checked={pace === p.key} onClick={() => edit(setPace)(p.key)}
                    className={`rounded-lg py-2 text-sm ${pace === p.key ? "bg-blue-600 font-semibold text-white" : "text-gray-600 dark:text-gray-300"}`}>
                    {p.label}<span className="block text-[10px] opacity-80">{p.kgPerWeek} kg/week</span>
                  </button>
                ))}
              </div>
            )}

            <p className="mt-3 rounded-2xl bg-white p-3 text-sm dark:bg-gray-900">
              {plan.goal === "maintain"
                ? <>Keep your weight with about <b>{plan.calories} kcal</b> a day.</>
                : <>About <b>{plan.weeks} weeks</b> at <b>{plan.calories} kcal</b> a day <span className="text-gray-500">(you burn ~{plan.maintenance})</span>.</>}
              {plan.floored && <span className="mt-1 block text-xs text-amber-700 dark:text-amber-400">We kept calories at a safe minimum, so this takes a little longer.</span>}
            </p>
            {flags.blocksLoss && (
              <p className="mt-2 flex gap-2 text-xs text-gray-600 dark:text-gray-300"><Info size={14} className="mt-0.5 shrink-0" />
                {flags.teen ? "Under 18, we don't set weight-loss targets. Your body is still growing." : "With a low BMI, we don't set weight-loss targets."}
              </p>
            )}
          </Card>
        )}

        {/* 3. Daily targets */}
        {complete && targets && (
          <Card title="Daily targets"
            right={custom && (
              <button type="button" onClick={resetTargets} className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                <RotateCcw size={12} /> Recommended
              </button>
            )}>
            <div className="flex h-3 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden>
              <div className={COLORS.protein} style={{ width: `${split.protein}%` }} />
              <div className={COLORS.carbs} style={{ width: `${split.carbs}%` }} />
              <div className={COLORS.fat} style={{ width: `${split.fat}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-xs text-gray-500 dark:text-gray-400">
              <span>Protein {split.protein}%</span><span>Carbs {split.carbs}%</span><span>Fat {split.fat}%</span>
            </div>

            <div className="mt-4 space-y-4">
              <TargetSlider label="Calories" unit="kcal" value={targets.calories} min={1200} max={4500} step={10}
                onChange={tune("calories")} accent="accent-blue-600"
                sub={plan && targets.calories !== plan.calories ? `Your plan suggests ${plan.calories} kcal` : "From your goal weight"} />
              <TargetSlider label="Protein" unit="g" value={targets.protein} min={Math.round(w * 0.5)} max={Math.round(w * 2.5)}
                onChange={tune("protein")} accent="accent-emerald-500" dot={COLORS.protein}
                sub={`${(targets.protein / w).toFixed(1)} g per kg of body weight`} />
              <TargetSlider label="Fat" unit="g" value={targets.fat} min={20} max={Math.max(40, Math.round(targets.calories / 18))}
                onChange={tune("fat")} accent="accent-rose-400" dot={COLORS.fat} />
              <div className="flex items-baseline justify-between">
                <span className="flex items-center gap-2 font-medium"><span className={`h-2.5 w-2.5 rounded-full ${COLORS.carbs}`} /> Carbs</span>
                <span className="text-right">
                  <span className="text-lg font-bold">{targets.carbs}<span className="text-sm font-medium text-gray-500"> g</span></span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">fills the calories left</span>
                </span>
              </div>
              <TargetSlider label="Fiber" unit="g" value={targets.fiber} min={15} max={60} onChange={tune("fiber")} accent="accent-lime-500" />
            </div>

            {notes.length > 0 && (
              <ul className="mt-4 space-y-1 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
                {notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </Card>
        )}

        {/* Exercise goal: three questions; the AI makes the week from them and from the weights in the log */}
        <Card title="Exercise goal" Icon={Dumbbell}>
          <p className="mb-2 text-sm font-medium">How many days a week do you want to work out?</p>
          <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Workout days per week">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={workouts === n}
                onClick={() => { edit(setWorkouts)(n); regenerate(); }}
                className={`rounded-xl py-2.5 text-sm font-bold ${workouts === n ? "bg-orange-500 text-white" : "bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-200"}`}>{n}</button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {workouts === 0 ? "No target: log exercise whenever you do it." : `Aim for ${workouts} ${workouts === 1 ? "day" : "days"} a week. Any day you log exercise counts.`}
          </p>

          {workouts > 0 && (
            <>
              <p className="mb-2 mt-4 text-sm font-medium">How long have you been lifting?</p>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {LEVELS.map((l) => (
                  <button key={l.key} type="button" aria-pressed={gymLevel === l.key} onClick={() => { edit(setGymLevel)(l.key); regenerate(); }}
                    className={`flex w-32 shrink-0 flex-col rounded-2xl border p-2.5 text-left transition ${gymLevel === l.key ? "border-orange-500 bg-orange-50 text-orange-800 dark:bg-orange-900/20 dark:text-orange-200" : "border-transparent bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>
                    <span className="text-sm font-semibold">{l.label}</span>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">{l.sub}</span>
                  </button>
                ))}
              </div>

              <p className="mb-2 mt-4 text-sm font-medium">What do you want to grow?</p>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="radiogroup" aria-label="Focus">
                {FOCUSES.map((f) => (
                  <button key={f.key} type="button" role="radio" aria-checked={gymFocus === f.key} onClick={() => { edit(setGymFocus)(f.key); regenerate(); }}
                    className={`rounded-lg px-1 py-2 text-xs font-medium leading-tight ${gymFocus === f.key ? "bg-white text-orange-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-600 dark:text-gray-300"}`}>{f.label}</button>
                ))}
              </div>

              <p className="mb-2 mt-5 text-sm font-medium">{customPlan ? "Your plan" : "Your suggested week"}</p>

              {aiStatus === "loading" && (
                <p role="status" className="mb-3 flex items-center gap-2 rounded-2xl bg-orange-50 p-3 text-sm text-orange-800 dark:bg-orange-900/20 dark:text-orange-200">
                  <Loader2 size={16} className="animate-spin" /> Building your week…
                </p>
              )}
              {aiStatus === "error" && (
                <div role="alert" className="mb-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
                  <p>{aiError} {aiHydrated?.sessions.length ? "Your last plan is still below." : "Here is our standard plan for now."}</p>
                  <button type="button" onClick={generate} className="mt-1.5 text-xs font-semibold underline">Try again</button>
                </div>
              )}
              {aiNote && aiStatus === "idle" && !customPlan && <p className="mb-3 text-sm text-gray-700 dark:text-gray-200">💡 {aiNote}</p>}

              {customPlan ? (
                <>
                  <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">This is your own plan, so changing the answers above won't change it.</p>
                  {planWeeks(customPlan).length > 1 && (
                    <div className="mb-3 flex gap-1.5" role="tablist" aria-label="Week of the plan">
                      {planWeeks(customPlan).map((_, i) => (
                        <button key={i} type="button" role="tab" aria-selected={weekTab === i} onClick={() => setWeekTab(i)}
                          className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${weekTab === i ? "bg-orange-500 text-white" : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>Week {i + 1}</button>
                      ))}
                      <span className="self-center text-xs text-gray-500 dark:text-gray-400">The weeks take turns.</span>
                    </div>
                  )}
                  <PlanEditor key={weekTab} plan={{ sessions: planWeeks(customPlan)[Math.min(weekTab, planWeeks(customPlan).length - 1)].sessions }} onChange={changePlan} />
                  <button type="button" onClick={() => { if (window.confirm("Make a new plan from your answers? Your edits will be replaced.")) { edit(setCustomPlan)(null); regenerate(); } }}
                    className="mt-3 text-xs font-semibold text-blue-600 dark:text-blue-400">Replace with a new plan from my answers</button>
                </>
              ) : shownPlan ? (
                <>
                  <GymPlanView plan={shownPlan} />
                  <button type="button" onClick={() => edit(setCustomPlan)({ ...dehydratePlan(shownPlan), edited: true })}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-orange-300 py-2.5 text-sm font-semibold text-orange-700 dark:border-orange-700 dark:text-orange-300">Edit this plan: days, exercises, sets</button>
                  <button type="button" onClick={regenerate} disabled={aiStatus === "loading"} className="mt-2 flex items-center gap-1 text-xs font-semibold text-blue-600 disabled:opacity-50 dark:text-blue-400"><Sparkles size={12} /> Make a new plan</button>
                </>
              ) : null}
            </>
          )}
        </Card>

        <p className="px-1 text-xs text-gray-500 dark:text-gray-400">
          Estimates for general guidance, not medical advice. Talk to a doctor before big changes to your diet.
        </p>
      </div>

      {/* Save: only when something changed */}
      {dirty && complete && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
          <button type="button" onClick={handleSave} disabled={saving}
            className="mx-auto block w-full max-w-md rounded-2xl bg-blue-600 py-3.5 text-base font-semibold text-white active:scale-[0.98] disabled:opacity-60">
            {saving ? "Saving…" : `Save · ${targets?.calories ?? ""} kcal a day`}
          </button>
        </div>
      )}
    </Layout>
  );
}
