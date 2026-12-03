import { Link } from "react-router-dom";
import { RotateCcw, ChevronLeft, Droplet } from "lucide-react";
import Layout from "../components/Layout";
import { Card, TargetSlider, SaveBar, GoalWeightCard, ActivityCard } from "../components/GoalParts";
import { NutritionSkeleton } from "../components/skeletons";
import { useGoals } from "../hooks/useGoals";
import { macroSplit, targetNotes } from "../utils/goals";
import { WATER_MIN, WATER_MAX, WATER_STEP, GLASS_ML, fmtWater } from "../utils/waterMath";

const COLORS = { protein: "bg-emerald-500", carbs: "bg-amber-400", fat: "bg-rose-400" };

// Daily calorie, macro and water goals. They follow the plan from the Profile page unless tuned here.
export default function ProfileNutrition() {
  const g = useGoals();
  const { loaded, complete, plan, targets, custom, profile } = g;
  const w = profile.weight || 1;
  const split = targets ? macroSplit(targets) : null;
  const notes = targets ? targetNotes(targets, profile.weight) : [];

  return (
    <Layout>
      <div className="mx-auto max-w-md space-y-4 pb-24">
        <div>
          <Link to="/profile" className="mb-1 flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Your goals</Link>
          <h1 className="text-2xl font-bold">Nutrition targets</h1>
        </div>

        {!loaded && <NutritionSkeleton />}

        {!complete && loaded && (
          <p className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-900/30 dark:text-blue-100">
            Fill in your weight, height and age on <Link to="/profile" className="font-semibold underline">your goals</Link> to see your targets.
          </p>
        )}

        {complete && <ActivityCard g={g} />}

        {complete && plan && <GoalWeightCard g={g} />}

        {complete && targets && (
          <Card title="Daily targets"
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
                sub={plan && targets.calories !== plan.calories ? `Your plan suggests ${plan.calories} kcal` : "From your goal weight"} />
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
              <TargetSlider label="Fiber" unit="g" value={targets.fiber} min={15} max={60} onChange={g.tune("fiber")} accent="accent-lime-500" />
            </div>

            {notes.length > 0 && (
              <ul className="mt-4 space-y-1 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
                {notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </Card>
        )}

        {complete && (
          <Card title="Water" Icon={Droplet}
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
      </div>

      <SaveBar show={g.dirty && complete} saving={g.saving} onSave={g.save} label={`Save · ${targets?.calories ?? ""} kcal · ${fmtWater(g.water)} water`} />
    </Layout>
  );
}
