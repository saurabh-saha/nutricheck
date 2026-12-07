import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams, useNavigate } from "react-router-dom";
import { RotateCcw, ChevronLeft, Droplet, Flower2, Minus, Plus, HeartPulse } from "lucide-react";
import Layout from "../components/Layout";
import { Card, TargetSlider, SaveBar, GoalWeightCard, ActivityCard } from "../components/GoalParts";
import { NutritionSkeleton, CardSkeleton } from "../components/skeletons";
import { Skeleton } from "../components/ui/skeleton";
import { useMeditation } from "../hooks/useMeditation";
import { MEDITATION_MIN, MEDITATION_MAX, fmtMinutes } from "../utils/meditationMath";
import { useGoals } from "../hooks/useGoals";
import { useHealth } from "../hooks/useHealth";
import TargetsCard from "../components/health/TargetsCard";
import { FoodTab } from "../components/health/HealthViews";
import MySupplements from "../components/health/MySupplements";
import { HEALTH_PATH, NUTRITION_PATH } from "../utils/health/routes";
import { effectiveTargets } from "../utils/health/targets";
import { EXTRA_INFO } from "../utils/nutrientExtras";
import { COPY } from "../utils/health/copy";
import { inSentence } from "../utils/health/markers";
import { macroSplit, targetNotes } from "../utils/goals";
import { WATER_MIN, WATER_MAX, WATER_STEP, GLASS_ML, fmtWater } from "../utils/waterMath";

const COLORS = { protein: "bg-emerald-500", carbs: "bg-amber-400", fat: "bg-rose-400" };

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

// The goals page: daily calories and macros, water, and meditation. Nutrition and water follow the plan from the Profile
// page unless tuned here (saved with the bar below); the meditation goal saves as you change it.
// Home's goal rows open this page at their own card (#targets, #water, #mind).
export default function ProfileNutrition() {
  const g = useGoals();
  const health = useHealth();
  const mind = useMeditation();
  const { hash } = useLocation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = params.get("tab") === "food" ? "food" : "goals"; // ?tab=food opens the Food tab
  const setTab = (id) => setParams(id === "food" ? { tab: "food" } : {}, { replace: true });
  const [savedFlash, setSavedFlash] = useState(false); // "Saved" after the meditation goal changes (it saves as you tap, unlike the Save bar goals)
  const changeMind = (m) => { mind.setGoal(m); setSavedFlash(true); setTimeout(() => setSavedFlash(false), 1600); };
  const { loaded, complete, plan, targets, custom, profile } = g;
  const w = profile.weight || 1;
  const split = targets ? macroSplit(targets) : null;
  const notes = targets ? targetNotes(targets, profile.weight) : [];
  // The lab report can raise the fibre target that Nutrition uses; say so here, with the same number and reason as the lab report card.
  // The numbers below are the ones the Nutrition page uses (one function, effectiveTargets), so Goals and Nutrition cannot disagree.
  const eff = targets ? effectiveTargets({ intake: targets, sex: health.person?.sex, markers: health.markers, nameOf: (m) => inSentence(m.name) }) : null;
  const extra = eff?.extra;
  const fiberNote = eff?.fiberRaise ? (
    <span className="flex items-start gap-1.5"><HeartPulse size={13} className="mt-0.5 shrink-0 text-rose-500" aria-hidden /><span>Effective target {eff.fiber} g: +{eff.fiberRaise} g. {eff.fiberWhy}</span></span>
  ) : undefined;

  // Arriving from a Home goal row: scroll to its card once the cards exist.
  useEffect(() => {
    if (!hash || !loaded || !mind.loaded) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash, loaded, mind.loaded]);

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <div>
          <Link to="/profile" className="mb-1 flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Your goals</Link>
          <h1 className="text-2xl font-bold">Goals</h1>
        </div>

        <div className="flex gap-1.5" role="tablist" aria-label="Goals sections">
          {[["goals", "Goals"], ["food", "Food"]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 flex-1 rounded-full px-4 text-sm font-medium ${tab === id ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200"}`}>{label}</button>
          ))}
        </div>

        {tab === "food" && (
          <div className="space-y-3">
            {health.loaded && health.signedIn && health.consented && health.reports.length > 0 ? (
              <>
                <FoodTab guidance={health.guidance} onAdd={(fix) => navigate(NUTRITION_PATH, { state: { healthAdd: fix } })} supplements={<MySupplements guidance={health.guidance} markers={health.markers} />} />
                <TargetsCard health={health} />
              </>
            ) : <p className="rounded-3xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-gray-800/70 dark:text-gray-300">{health.loaded ? "Food ideas come from your lab results. Add a report in Health to see them." : "Loading…"}</p>}
            <Link to={HEALTH_PATH} className="flex min-h-11 items-center justify-between rounded-2xl bg-gray-50 px-4 text-sm font-semibold dark:bg-gray-800/70">See your lab results <span className="text-blue-600 dark:text-blue-400">Open →</span></Link>
          </div>
        )}

        <div className={tab === "food" ? "hidden" : "space-y-4"}>
        {!loaded && <NutritionSkeleton />}

        {!complete && loaded && (
          <p className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-900/30 dark:text-blue-100">
            Fill in your weight, height and age on <Link to="/profile" className="font-semibold underline">your goals</Link> to see your targets.
          </p>
        )}

        {complete && <ActivityCard g={g} />}

        {complete && plan && <GoalWeightCard g={g} />}

        {complete && targets && (
          <Card id="targets" title="Daily targets"
            right={custom && (
              <button type="button" onClick={g.resetTargets} className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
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
                onChange={g.tune("calories")} accent="accent-blue-600"
                sub={`${plan && targets.calories !== plan.calories ? `Your plan suggests ${plan.calories} kcal` : "From your goal weight"} · Sugar: under ${extra.sugar.amount} g a day`} />
              <TargetSlider label="Protein" unit="g" value={targets.protein} min={Math.round(w * 0.5)} max={Math.round(w * 2.5)}
                onChange={g.tune("protein")} accent="accent-emerald-500" dot={COLORS.protein}
                sub={`${(targets.protein / w).toFixed(1)} g per kg of body weight`} />
              <TargetSlider label="Fat" unit="g" value={targets.fat} min={20} max={Math.max(40, Math.round(targets.calories / 18))}
                onChange={g.tune("fat")} accent="accent-rose-400" dot={COLORS.fat} />
              <div className="flex items-baseline justify-between">
                <span className="flex items-center gap-2 font-medium"><span className={`h-2.5 w-2.5 rounded-full ${COLORS.carbs}`} /> Carbs</span>
                <span className="text-right">
                  <span className="text-lg font-bold">{targets.carbs}<span className="text-sm font-medium text-gray-500"> g</span></span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">fills the calories left</span>
                </span>
              </div>
              <TargetSlider label="Fiber" unit="g" value={targets.fiber} min={15} max={60} onChange={g.tune("fiber")} accent="accent-lime-500"
                sub={fiberNote} />
            </div>

            <div className="mt-4 space-y-1.5" aria-label="Limits and goals (estimates)">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Limits and goals · estimates</p>
              {["saturatedFat", "omega3"].map((k) => (
                <div key={k} className="rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
                  <div className="flex justify-between gap-2 text-sm"><span className="font-medium">{EXTRA_INFO[k].label} ({EXTRA_INFO[k].kind})</span><span className="font-semibold tabular-nums">{EXTRA_INFO[k].kind === "limit" ? "under " : "goal "}{extra[k].amount} g</span></div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{extra[k].reason} {COPY.estimate}</p>
                </div>
              ))}
            </div>

            {notes.length > 0 && (
              <ul className="mt-4 space-y-1 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
                {notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </Card>
        )}

        {complete && (
          <Card id="water" title="Hydration" Icon={Droplet}
            right={g.waterCustom && (
              <button type="button" onClick={g.resetWater} className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                <RotateCcw size={12} /> Recommended
              </button>
            )}>
            <TargetSlider label="Daily water" unit="" value={fmtWater(g.water)} min={WATER_MIN} max={WATER_MAX} step={WATER_STEP}
              rawValue={g.water} onChange={g.setWater} accent="accent-sky-500"
              sub={`${Math.round(g.water / GLASS_ML)} glasses of ${GLASS_ML} ml · about ${fmtWater(g.waterSuggested)} suits your weight`} />
          </Card>
        )}

        {!mind.loaded ? (
          <CardSkeleton label="Loading meditation goal"><div className="flex h-10 items-center justify-between"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-32" /></div></CardSkeleton>
        ) : (
          <Card id="mind" title="Mind" Icon={Flower2} right={<span className={`text-xs font-medium text-emerald-600 transition-opacity dark:text-emerald-400 ${savedFlash ? "opacity-100" : "opacity-0"}`} role="status">{savedFlash ? "Saved ✓" : ""}</span>}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-gray-400">Minutes a day</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => changeMind(mind.goal - 1)} disabled={mind.goal <= MEDITATION_MIN} aria-label="Lower meditation goal" className={roundBtn}><Minus size={16} /></button>
                <span className="min-w-[3.5rem] text-center text-xl font-semibold tabular-nums" aria-live="polite">{fmtMinutes(mind.goal)}</span>
                <button type="button" onClick={() => changeMind(mind.goal + 1)} disabled={mind.goal >= MEDITATION_MAX} aria-label="Raise meditation goal" className={roundBtn}><Plus size={16} /></button>
              </div>
            </div>
          </Card>
        )}

        <Link to="/planner" className="flex items-center justify-between rounded-3xl bg-gray-50 p-4 text-sm font-semibold dark:bg-gray-800/70">
          Body: your workout plan <span className="text-blue-600 dark:text-blue-400">Open →</span>
        </Link>
        </div>
      </div>

      <SaveBar show={g.dirty && complete && tab !== "food"} saving={g.saving} onSave={g.save} label={`Save · ${targets?.calories ?? ""} kcal · ${fmtWater(g.water)} water`} />
    </Layout>
  );
}
