import { useMemo, useState } from "react";
import { Plus, ChevronDown } from "lucide-react";
import { suggestFor, goEasyFor } from "../../utils/health/suggestions";
import { EXTRA_INFO, limitState, goalState } from "../../utils/nutrientExtras";
import { mealForHour } from "../../utils/mealPlan";

/**
 * Foods for one focus, from our own food data: name, a typical portion, calories, one or two relevant nutrients, why, and an Add button.
 * onAdd gets what the Nutrition page's suggested-fix flow takes (name, quantity, unit, nutrition, meal for now). Foods to go easy on are collapsed.
 */
const LEVEL_TEXT = { ok: "text-emerald-700 dark:text-emerald-400", near: "text-amber-700 dark:text-amber-300", over: "text-rose-700 dark:text-rose-300", under: "text-gray-600 dark:text-gray-300", met: "text-emerald-700 dark:text-emerald-400" };

// Today's saturated fat against its limit and omega-3 against its goal, for the focus that is about them.
function TodayLine({ today, keys }) {
  return (
    <ul className="space-y-0.5 rounded-xl bg-gray-50 p-2 text-xs dark:bg-gray-800/60" aria-label="Today so far">
      {keys.map((k) => {
        const ex = today.day[k], t = today.targets[k].amount, info = EXTRA_INFO[k];
        const st = info.kind === "limit" ? limitState(ex.value, t) : goalState(ex.value, t);
        return (
          <li key={k} className={`flex justify-between gap-2 tabular-nums ${ex.state === "none" ? "text-gray-500 dark:text-gray-400" : LEVEL_TEXT[st.level]}`}>
            <span>{info.label} today</span>
            <span>{ex.state === "none" ? "not tracked yet" : `${ex.value} / ${info.kind === "limit" ? "under " : ""}${t} g${ex.state === "partial" ? " · partly tracked" : ""} · est.`}</span>
          </li>
        );
      })}
    </ul>
  );
}

const SORTS = [["fit", "Best fit"], ["satFat", "Lowest saturated fat"], ["omega3", "Most omega-3"], ["sugar", "Lowest sugar"], ["vitaminD", "Most vitamin D"]];
const SORT_INFO = { satFat: ["saturatedFat", "g", "sat. fat"], sugar: ["sugar", "g", "sugar"], omega3: ["omega3", "g", "omega-3"], vitaminD: ["vitaminD", "µg", "vitamin D"] };

export default function Suggestions({ card, onAdd, today }) {
  const keys = [card.easeOff.includes("satFat") && "saturatedFat", card.focus.includes("omega3") && "omega3"].filter(Boolean);
  const sortable = Boolean(keys.length || (card.by && card.by !== "fit"));
  const [by, setBy] = useState(card.by || "fit");
  const list = useMemo(() => suggestFor(card, { by }), [card, by]);
  const easy = useMemo(() => goEasyFor(card), [card]);
  const [showEasy, setShowEasy] = useState(false);
  return (
    <div className="space-y-2">
      {today && keys.length > 0 && <TodayLine today={today} keys={keys} />}
      {sortable && (
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Sort foods">
          {SORTS.filter(([id]) => id === "fit" || id === card.by || (id === "satFat" && keys.includes("saturatedFat")) || (id === "omega3" && keys.includes("omega3"))).map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={by === id} onClick={() => setBy(id)} className={`min-h-11 rounded-full px-3 text-xs font-medium ${by === id ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{label}</button>)}
        </div>
      )}
      {list.length === 0 && <p className="text-xs text-gray-500 dark:text-gray-400">No foods in our list match this yet.</p>}
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {list.map((s) => (
          <li key={s.slug} className="flex items-center gap-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{s.name}</p>
              <p className="text-xs text-gray-500 tabular-nums dark:text-gray-400">{s.portion} · {s.calories} kcal · {s.nutrients.join(" · ")}{SORT_INFO[by] ? ` · ${SORT_INFO[by][2]} ${s.extras[SORT_INFO[by][0]] !== undefined ? `${s.extras[SORT_INFO[by][0]]} ${SORT_INFO[by][1]}` : "unknown"}` : ""}</p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">Why this: {s.why}</p>
            </div>
            <button type="button" onClick={() => onAdd({ ...s.fix, meal: mealForHour(new Date().getHours()) })} aria-label={`Add ${s.name}`}
              className="flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-blue-600 px-3 text-xs font-semibold text-white active:scale-95"><Plus size={14} aria-hidden /> Add</button>
          </li>
        ))}
      </ul>
      {easy.length > 0 && (
        <div>
          <button type="button" onClick={() => setShowEasy((v) => !v)} aria-expanded={showEasy} className="flex min-h-11 items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-200">Foods to go easy on ({easy.length}) <ChevronDown size={12} className={`transition ${showEasy ? "rotate-180" : ""}`} aria-hidden /></button>
          {showEasy && <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-300">{easy.map((s) => <li key={s.slug}>{s.name} <span className="text-gray-500 tabular-nums dark:text-gray-400">({s.portion}, {s.calories} kcal)</span></li>)}</ul>}
        </div>
      )}
    </div>
  );
}
