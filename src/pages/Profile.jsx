import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { Armchair, Footprints, Bike, Dumbbell, Flame, Scale, Target, RotateCcw, Info, Sparkles } from "lucide-react";
import Layout from "../components/Layout";
import { useIntake } from "../context/ProfileContext";
import { auth } from "../utils/firebaseConfig";
import { loadProfile, saveProfile } from "../utils/profile";
import { PARTS, PART_LABEL, LEVELS, FOCUSES, suggestDays, buildPlan, mainLiftOf, dehydratePlan, planWeeks, withWeek, planFromWeeks } from "../utils/gymPlan";
import { suggestPlanWithAI } from "../utils/gemini";
import { getTodayDate } from "../utils/nutritionTracker";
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
  const [gymStyle, setGymStyle] = useState("split"); // "split": one day per muscle group; "twice": each muscle twice a week
  const [aiMotive, setAiMotive] = useState("");
  const [aiTwoWeeks, setAiTwoWeeks] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState("");
  const [aiError, setAiError] = useState("");
  const [weekTab, setWeekTab] = useState(0);
  const [customPlan, setCustomPlan] = useState(null); // the plan as you edited it (null: use the suggestion)
  const [parts, setParts] = useState(() => Object.fromEntries(PARTS.map((p) => [p, { days: suggestDays({ perWeek: 3 })[p], kg: "" }]))); // days a week + weight now, per body part
  const [goalWeight, setGoalWeight] = useState("");
  const [pace, setPace] = useState("steady");
  const [targets, setTargets] = useState(null); // { calories, protein, fat, fiber, carbs }
  const [custom, setCustom] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async () => {
      const p = await loadProfile();
      if (p) {
        setAge(p.age ?? ""); setSex(p.sex || "female"); setHeight(p.height ?? ""); setWeight(p.weight ?? "");
        setSavedWeight(p.weight ?? null); setWeightUpdatedAt(p.weightUpdatedAt || null);
        setActivityLevel(Number(p.activityLevel) || 1.375);
        const perWeek = Number.isInteger(p.workoutsPerWeek) ? p.workoutsPerWeek : 3;
        setWorkouts(perWeek);
        setGymLevel(p.gym?.level || "some");
        setGymFocus(p.gym?.focus || "balanced");
        setGymStyle(p.gym?.style || "split");
        setAiMotive(p.gym?.motive || "");
        setCustomPlan(p.gym?.plan?.sessions?.length ? p.gym.plan : null);
        const days = suggestDays({ perWeek, focus: p.gym?.focus || "balanced" });
        setParts(Object.fromEntries(PARTS.map((k) => [k, { days: p.gym?.parts?.[k]?.days ?? days[k], kg: p.gym?.parts?.[k]?.kg ?? "" }])));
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
      gym: { level: gymLevel, focus: gymFocus, style: gymStyle, motive: aiMotive.trim() || null, plan: customPlan, parts: Object.fromEntries(PARTS.map((k) => [k, { days: parts[k].days, kg: Number(parts[k].kg) > 0 ? Number(parts[k].kg) : null }])) },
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

  const planPreview = useMemo(() => buildPlan({ perWeek: workouts, level: gymLevel, focus: gymFocus, parts, style: gymStyle }), [workouts, gymLevel, gymFocus, parts, gymStyle]);
  // Edits keep the training days in step with the plan: add a day and "days a week" follows.
  const changePlan = (plan) => {
    setCustomPlan((cur) => (planWeeks(cur).length > 1 ? withWeek(cur, weekTab, plan.sessions) : plan));
    setDirty(true);
    setWorkouts(Math.min(7, Math.max(1, plan.sessions.length)));
  };

  // Ask the AI: it gets the goal, level, days, weights and the current plan, and fills these inputs and the plan.
  const askAI = async () => {
    setAiBusy(true); setAiError(""); setAiNote("");
    const payload = {
      motive: aiMotive.trim(), level: gymLevel, focus: gymFocus, perWeek: workouts,
      parts: Object.fromEntries(PARTS.map((k) => [k, { days: parts[k].days, kg: Number(parts[k].kg) > 0 ? Number(parts[k].kg) : null }])),
    };
    const summary = (sessions) => sessions.map((d) => ({ name: d.name, exercises: d.exercises.map((e) => ({ id: e.id, sets: e.sets.map((x) => [x.reps, x.kg ?? 0]) })) }));
    try {
      const current = customPlan ? planWeeks(customPlan)[0].sessions : planPreview ? dehydratePlan(planPreview).sessions : [];
      const one = await suggestPlanWithAI({ ...payload, weekNo: 1, current: summary(current) });
      const weeks = [one.sessions];
      if (aiTwoWeeks) {
        // Week 2 is asked for separately, with week 1 in front of it, so each answer stays short enough to finish.
        const two = await suggestPlanWithAI({ ...payload, weekNo: 2, perWeek: one.perWeek, current: summary(one.sessions) });
        weeks.push(two.sessions);
      }
      edit(setWorkouts)(Math.min(7, Math.max(1, one.perWeek)));
      edit(setParts)((cur) => Object.fromEntries(PARTS.map((k) => [k, { ...cur[k], days: one.parts[k].days }])));
      edit(setCustomPlan)(planFromWeeks(weeks, getTodayDate()));
      setWeekTab(0);
      setAiNote(one.note);
    } catch (err) {
      setAiError(err.message || "The AI couldn't make a plan just now. Please try again.");
    } finally {
      setAiBusy(false);
    }
  };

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

        {/* Exercise goal: training days, then each body part, then the plan that follows */}
        <Card title="Exercise goal" Icon={Dumbbell}>
          <p className="mb-2 text-sm font-medium">How many days a week do you want to work out?</p>
          <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Workout days per week">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={workouts === n} onClick={() => {
                  edit(setWorkouts)(n)
                  // Body-part days can't exceed the training days; if none were set yet, suggest them.
                  edit(setParts)((cur) => {
                    const d = suggestDays({ perWeek: n, focus: gymFocus })
                    const none = PARTS.every((k) => !cur[k].days)
                    return Object.fromEntries(PARTS.map((k) => [k, { ...cur[k], days: none ? d[k] : Math.min(cur[k].days, Math.max(n, 1)) }]))
                  })
                }}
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
                  <button key={l.key} type="button" aria-pressed={gymLevel === l.key} onClick={() => edit(setGymLevel)(l.key)}
                    className={`flex w-32 shrink-0 flex-col rounded-2xl border p-2.5 text-left transition ${gymLevel === l.key ? "border-orange-500 bg-orange-50 text-orange-800 dark:bg-orange-900/20 dark:text-orange-200" : "border-transparent bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>
                    <span className="text-sm font-semibold">{l.label}</span>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">{l.sub}</span>
                  </button>
                ))}
              </div>

              <p className="mb-2 mt-4 text-sm font-medium">How do you want the week laid out?</p>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="radiogroup" aria-label="Plan style">
                {[["split", "Split by body part"], ["twice", "Each muscle twice a week"]].map(([key, label]) => (
                  <button key={key} type="button" role="radio" aria-checked={gymStyle === key} onClick={() => edit(setGymStyle)(key)}
                    className={`rounded-lg px-1 py-2 text-xs font-medium leading-tight ${gymStyle === key ? "bg-white text-orange-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-600 dark:text-gray-300"}`}>{label}</button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                {gymStyle === "split" ? "Chest & arms, back & shoulders, legs, glutes: each on its own day, up to 6 exercises a day." : "Upper and lower body days that hit every muscle about twice a week, up to 4 exercises a day."}
              </p>

              {gymStyle === "twice" && (<>
              <p className="mb-2 mt-4 text-sm font-medium">What do you want to grow?</p>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="radiogroup" aria-label="Focus">
                {FOCUSES.map((f) => (
                  <button key={f.key} type="button" role="radio" aria-checked={gymFocus === f.key}
                    onClick={() => { edit(setGymFocus)(f.key); const d = suggestDays({ perWeek: workouts, focus: f.key }); edit(setParts)((cur) => Object.fromEntries(PARTS.map((k) => [k, { ...cur[k], days: d[k] }]))); }}
                    className={`rounded-lg px-1 py-2 text-xs font-medium leading-tight ${gymFocus === f.key ? "bg-white text-orange-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-600 dark:text-gray-300"}`}>{f.label}</button>
                ))}
              </div>
              </>)}

              <div className="mb-2 mt-4 flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{gymStyle === "split" ? "Your weights" : "Each body part"}</p>
                {gymStyle === "twice" && (
                  <button type="button" onClick={() => { const d = suggestDays({ perWeek: workouts, focus: gymFocus }); edit(setParts)((cur) => Object.fromEntries(PARTS.map((k) => [k, { ...cur[k], days: d[k] }]))); }}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400">Suggest days for me</button>
                )}
              </div>
              <ul className="space-y-2">
                {PARTS.map((k) => {
                  const lift = mainLiftOf(k);
                  return (
                    <li key={k} className="rounded-2xl bg-white p-3 dark:bg-gray-900">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold">{PART_LABEL[k]}</span>
                        {gymStyle === "twice" && (<span className="flex items-center gap-1" role="radiogroup" aria-label={`${PART_LABEL[k]} days a week`}>
                          {Array.from({ length: Math.min(4, Math.max(workouts, 1)) + 1 }, (_, n) => n).map((n) => (
                            <button key={n} type="button" role="radio" aria-checked={parts[k].days === n} aria-label={`${n} days`} onClick={() => edit(setParts)((cur) => ({ ...cur, [k]: { ...cur[k], days: n } }))}
                              className={`h-8 w-8 rounded-full text-sm font-bold ${parts[k].days === n ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"}`}>{n}</button>
                          ))}
                          <span className="ml-0.5 text-xs text-gray-500">days</span>
                        </span>)}
                      </div>
                      <label className="mt-2 flex items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
                        <span>{lift?.name} now (about 10 reps)</span>
                        <span className="flex items-center gap-1">
                          <input type="number" inputMode="decimal" min={0} step={2.5} max={500} placeholder="optional" aria-label={`${PART_LABEL[k]}: ${lift?.name} weight in kg`} value={parts[k].kg}
                            onChange={(e) => edit(setParts)((cur) => ({ ...cur, [k]: { ...cur[k], kg: e.target.value === "" ? "" : Math.min(500, Math.max(0, Number(e.target.value))) } }))}
                            className="w-20 rounded-lg bg-gray-100 px-2 py-1.5 text-center text-sm font-semibold text-gray-900 outline-none focus:ring-2 focus:ring-orange-500 dark:bg-gray-800 dark:text-white" />
                          kg
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>

              <div className="mt-4 rounded-2xl border border-orange-200 bg-orange-50/60 p-3 dark:border-orange-900/50 dark:bg-orange-900/10">
                <label className="block text-sm font-medium" htmlFor="ai-motive">Your goal, in your words <span className="font-normal text-gray-500">(optional)</span></label>
                <textarea id="ai-motive" rows={2} maxLength={280} value={aiMotive} onChange={(e) => edit(setAiMotive)(e.target.value)}
                  placeholder="e.g. grow my upper body, I only have 45 minutes, sore knees"
                  className="mt-1.5 w-full resize-none rounded-xl bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-500 dark:bg-gray-900" />
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button type="button" onClick={askAI} disabled={aiBusy}
                    className="flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white active:scale-95 disabled:opacity-60">
                    <Sparkles size={15} /> {aiBusy ? (aiTwoWeeks ? "Planning two weeks…" : "Planning…") : "Suggest with AI"}
                  </button>
                  <label className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300">
                    <input type="checkbox" checked={aiTwoWeeks} onChange={(e) => setAiTwoWeeks(e.target.checked)} disabled={aiBusy} className="h-4 w-4 accent-orange-500" /> 2-week plan
                  </label>
                </div>
                <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">It reads your goal, experience, days, the weights above and your current plan, then fills in the plan. You can edit it after.</p>
                {aiError && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{aiError}</p>}
                {aiNote && <p className="mt-2 text-sm text-gray-700 dark:text-gray-200">💡 {aiNote}</p>}
              </div>

              <p className="mb-2 mt-4 text-sm font-medium">{customPlan ? "Your plan" : "Your suggested week"}</p>
              {customPlan ? (
                <>
                  <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">This is your own plan. Changing the answers above won't change it.</p>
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
                  <button type="button" onClick={() => { if (window.confirm("Go back to the suggested plan? Your edits will be replaced.")) edit(setCustomPlan)(null); }}
                    className="mt-3 text-xs font-semibold text-blue-600 dark:text-blue-400">Back to the suggested plan</button>
                </>
              ) : planPreview ? (
                <>
                  {planPreview.unused > 0 && gymStyle === "twice" && (
                    <div className="mb-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
                      <p>You chose {workouts} workouts a week, but with one day for each body part everything fits into {planPreview.sessions.length}. To get {workouts} workouts, give some body parts more days.</p>
                      <button type="button" onClick={() => { const d = suggestDays({ perWeek: workouts, focus: gymFocus }); edit(setParts)((cur) => Object.fromEntries(PARTS.map((k) => [k, { ...cur[k], days: d[k] }]))); }}
                        className="mt-1.5 text-xs font-semibold underline">Suggest days for me</button>
                    </div>
                  )}
                  <GymPlanView plan={planPreview} />
                  <button type="button" onClick={() => edit(setCustomPlan)(dehydratePlan(planPreview))}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-orange-300 py-2.5 text-sm font-semibold text-orange-700 dark:border-orange-700 dark:text-orange-300">Edit this plan: days, exercises, sets</button>
                </>
              ) : <p className="text-xs text-gray-500 dark:text-gray-400">Give at least one body part a day to see a plan.</p>}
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
