import { useMemo, useState } from "react";
import { Plus, ChevronDown } from "lucide-react";
import { suggestFor, goEasyFor } from "../../utils/health/suggestions";
import { mealForHour } from "../../utils/mealPlan";

/**
 * Foods for one focus, from our own food data: name, a typical portion, calories, one or two relevant nutrients, why, and an Add button.
 * onAdd gets what the Nutrition page's suggested-fix flow takes (name, quantity, unit, nutrition, meal for now). Foods to go easy on are collapsed.
 */
export default function Suggestions({ card, onAdd }) {
  const list = useMemo(() => suggestFor(card), [card]);
  const easy = useMemo(() => goEasyFor(card), [card]);
  const [showEasy, setShowEasy] = useState(false);
  return (
    <div className="space-y-2">
      {list.length === 0 && <p className="text-xs text-gray-500 dark:text-gray-400">No foods in our list match this yet.</p>}
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {list.map((s) => (
          <li key={s.slug} className="flex items-center gap-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{s.name}</p>
              <p className="text-xs text-gray-500 tabular-nums dark:text-gray-400">{s.portion} · {s.calories} kcal · {s.nutrients.join(" · ")}</p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">Why this: {s.why}</p>
            </div>
            <button type="button" onClick={() => onAdd({ ...s.fix, meal: mealForHour(new Date().getHours()) })} aria-label={`Add ${s.name}`}
              className="flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-blue-600 px-3 text-xs font-semibold text-white active:scale-95"><Plus size={14} aria-hidden /> Add</button>
          </li>
        ))}
      </ul>
      {easy.length > 0 && (
        <div>
          <button type="button" onClick={() => setShowEasy((v) => !v)} aria-expanded={showEasy} className="flex min-h-9 items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-200">Foods to go easy on ({easy.length}) <ChevronDown size={12} className={`transition ${showEasy ? "rotate-180" : ""}`} aria-hidden /></button>
          {showEasy && <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-300">{easy.map((s) => <li key={s.slug}>{s.name} <span className="text-gray-500 tabular-nums dark:text-gray-400">({s.portion}, {s.calories} kcal)</span></li>)}</ul>}
        </div>
      )}
    </div>
  );
}
