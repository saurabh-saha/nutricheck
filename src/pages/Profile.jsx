import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { HEALTH_PATH, FOOD_PATH } from "../utils/health/routes";
import { useHealth } from "../hooks/useHealth";
import { healthStatus } from "../utils/health/summary";
import { Dumbbell, ChevronRight, Apple, HeartPulse, Salad } from "lucide-react";
import GuestBanner from "../components/GuestBanner";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../utils/firebaseConfig";
import Layout from "../components/Layout";
import { Card, SaveBar } from "../components/GoalParts";
import { useWeightLock } from "../hooks/useWeightLock";
import { lockReason } from "../utils/weightLog";
import ProfileFields from "../components/ProfileFields";
import { YouCardSkeleton, LinkCardSkeleton } from "../components/skeletons";
import { useGoals } from "../hooks/useGoals";
import { LEVELS, FOCUSES } from "../utils/gymPlan";
import { daysSince } from "../utils/goals";
import { fmtWater } from "../utils/waterMath";
import { ROUTES } from "../routes";

const ago = (iso) => {
  const d = daysSince(iso);
  if (d === null) return "Not updated yet";
  if (d === 0) return "Updated today";
  if (d === 1) return "Updated yesterday";
  return `Updated ${d} days ago`;
};

export default function Profile() {
  const g = useGoals();
  const lock = useWeightLock();
  const [user, authLoading] = useAuthState(auth);
  const health = useHealth();
  const location = useLocation();
  const focusWeight = new URLSearchParams(location.search).get("focus") === "weight";
  const weightRef = useRef(null);
  const { loaded, complete, targets, bmi, gym } = g;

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
          <h1 className="text-2xl font-bold">Your goals</h1>
        </div>

        {!loaded ? <><YouCardSkeleton /><LinkCardSkeleton /><LinkCardSkeleton /></> : <>
        {/* 1. About you */}
        <ProfileFields saved={{ weight: g.weight, height: g.height, age: g.age, sex: g.sex }} impactOf={g.impactOf} onSave={g.applyProfile} saving={g.saving}
          right={bmi && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-gray-900 dark:text-gray-300">BMI {bmi.toFixed(1)}</span>}
          hint={ago(g.weightUpdatedAt)} weightLock={{ locked: lock.locked, reason: lockReason(lock) }} weightRef={weightRef} highlightWeight={focusWeight} />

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

      <SaveBar show={g.dirty && complete} saving={g.saving} onSave={g.save} label={`Save · ${targets?.calories ?? ""} kcal a day`} />
    </Layout>
  );
}
