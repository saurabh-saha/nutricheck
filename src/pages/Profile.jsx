import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { HEALTH_PATH, FOOD_PATH } from "../utils/health/routes";
import { useHealth } from "../hooks/useHealth";
import { healthStatus } from "../utils/health/summary";
import { Dumbbell, Scale, ChevronLeft, ChevronRight, Apple, HeartPulse, Salad } from "lucide-react";
import GuestBanner from "../components/GuestBanner";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../utils/firebaseConfig";
import Layout from "../components/Layout";
import { Card, NumberTile, SaveBar } from "../components/GoalParts";
import ProfileChangeDialog from "../components/ProfileChangeDialog";
import { implausible, impactText } from "../utils/profileImpact";
import { YouCardSkeleton, LinkCardSkeleton } from "../components/skeletons";
import { useGoals } from "../hooks/useGoals";
import { LEVELS, FOCUSES } from "../utils/gymPlan";
import { daysSince } from "../utils/goals";
import { fmtWater } from "../utils/waterMath";
import { ROUTES, GOAL_WEIGHT_PATH } from "../routes";

const ago = (iso) => {
  const d = daysSince(iso);
  if (d === null) return "Not updated yet";
  if (d === 0) return "Updated today";
  if (d === 1) return "Updated yesterday";
  return `Updated ${d} days ago`;
};

export default function Profile() {
  const g = useGoals();
  const [user, authLoading] = useAuthState(auth);
  const health = useHealth();
  const location = useLocation();
  const focusWeight = new URLSearchParams(location.search).get("focus") === "weight";
  const fromGoal = new URLSearchParams(location.search).get("from") === "goal";
  const weightRef = useRef(null);
  const { loaded, complete, targets, bmi, gym } = g;

  // Weight, height, age and sex are not applied silently: finishing an edit (leaving the box, Enter, or tapping a sex) asks first and says
  // what it does to the goals. "Keep current" changes nothing; "Apply change" applies and saves.
  const [change, setChange] = useState(null);
  const [resetKey, setResetKey] = useState(0); // remounts the number boxes so a cancelled draft goes back to the saved value
  const current = { weight: g.weight, height: g.height, age: g.age, sex: g.sex };
  const propose = (field, raw) => {
    if (change) return; // one question per edit (Enter and then leaving the box would otherwise ask twice)
    const value = field === "sex" ? raw : String(raw).trim();
    const same = field === "sex" ? current.sex === value : Number(current[field]) === Number(value);
    if (value === "" || same) { if (value === "") setResetKey((k) => k + 1); return; }
    const title = field === "sex" ? "Change sex?" : `Change ${field}?`;
    const problem = implausible(field, value);
    if (problem) { setChange({ field, value, title, problem, lines: [], rows: [] }); return; }
    const patch = { [field]: field === "sex" ? value : Number(value) };
    const impact = g.impactOf(patch);
    if (impact.rows.length === 0) { g.applyProfile({ [field]: value }); return; } // nothing derived changes: just save it
    setChange({ field, value, title, problem: "", rows: impact.rows, lines: impactText(field, current[field], value, impact) });
  };
  const keepCurrent = () => { setChange(null); setResetKey((k) => k + 1); };
  const applyChange = () => { g.applyProfile({ [change.field]: change.value }); setChange(null); };

  useEffect(() => {
    if (loaded && focusWeight) {
      weightRef.current?.scrollIntoView({ block: "center" });
      weightRef.current?.focus();
    }
  }, [loaded, focusWeight]);

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        {!authLoading && !user && <GuestBanner />}
        <div>
          {fromGoal && <Link to={GOAL_WEIGHT_PATH} className="mb-1 flex min-h-11 items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Back to goal weight</Link>}
          <h1 className="text-2xl font-bold">Your goals</h1>
        </div>

        {!loaded ? <><YouCardSkeleton /><LinkCardSkeleton /><LinkCardSkeleton /></> : <>
        {/* 1. About you */}
        <Card title="You" Icon={Scale}
          right={bmi && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-gray-900 dark:text-gray-300">BMI {bmi.toFixed(1)}</span>}>
          <div className="grid grid-cols-2 gap-2">
            <NumberTile key={`w${resetKey}`} label="Weight" unit="kg" value={g.weight} onChange={g.edit(g.setWeight)} onCommit={(v) => propose("weight", v)} inputRef={weightRef} field="weight"
              hint={ago(g.weightUpdatedAt)} highlight={focusWeight} />
            <NumberTile key={`h${resetKey}`} label="Height" unit="cm" value={g.height} onChange={g.edit(g.setHeight)} onCommit={(v) => propose("height", v)} field="height" />
            <NumberTile key={`a${resetKey}`} label="Age" unit="yrs" value={g.age} onChange={g.edit(g.setAge)} onCommit={(v) => propose("age", v)} field="age" />
            <div className="rounded-2xl bg-white p-3 dark:bg-gray-900">
              <span className="block text-xs text-gray-500 dark:text-gray-400">Sex</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
                {["female", "male"].map((s) => (
                  <button key={s} type="button" onClick={() => propose("sex", s)}
                    className={`rounded-lg py-1.5 text-sm font-medium capitalize ${g.sex === s ? "bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-500"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {!complete && loaded && (
          <p className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-900/30 dark:text-blue-100">
            Fill in your weight, height and age to see your plan.
          </p>
        )}

        {/* Daily targets and water have their own page, so this one stays short */}
        {complete && targets && (
          <Link to={ROUTES.nutritionGoals} className="flex items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-500 text-white"><Apple size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Goals</span>
              <span className="block text-xs text-gray-500 dark:text-gray-400">
                {g.gw} kg goal · {targets.calories} kcal · {fmtWater(g.water)} water
              </span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-gray-400" />
          </Link>
        )}

        {/* Food: ideas from your lab results, supplements, questions for the doctor */}
        <Link to={FOOD_PATH} className="flex items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-orange-500 text-white"><Salad size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Food</span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">{health.loaded && health.consented && health.reports.length > 0 ? `${health.guidance.cards.length} food tip${health.guidance.cards.length === 1 ? "" : "s"} from your lab report` : "Foods for your goals"}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-gray-400" />
        </Link>

        {/* Lab reports: food tips from your results (signed in, stored in your account only) */}
        <Link to={HEALTH_PATH} className="flex items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rose-500 text-white"><HeartPulse size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Health</span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">{health.loaded && health.consented ? healthStatus(health.reports, health.markers) : "Add a lab report to get food tips made for you"}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-gray-400" />
        </Link>

        {/* The gym plan lives on its own page now */}
        <Link to={ROUTES.bodyGoals} className="flex items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white"><Dumbbell size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Workout plan</span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">
              {gym?.set && gym.perWeek === 0 ? "No gym plan" : gym?.set ? `${gym.perWeek} days · ${LEVELS.find((l) => l.key === gym.level)?.label} · ${FOCUSES.find((f) => f.key === gym.focus)?.label}` : "Get a week of workouts built from your log"}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-gray-400" />
        </Link>
        </>}

        <p className="px-1 text-xs text-gray-500 dark:text-gray-400">
          Estimates for general guidance, not medical advice. Talk to a doctor before big changes to your diet.
        </p>
      </div>

      <ProfileChangeDialog change={change} onApply={applyChange} onKeep={keepCurrent} saving={g.saving} />
      <SaveBar show={g.dirty && complete} saving={g.saving} onSave={g.save} label={`Save · ${targets?.calories ?? ""} kcal a day`} />
    </Layout>
  );
}
