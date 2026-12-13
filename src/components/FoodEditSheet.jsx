import { useEffect, useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { MEALS, getTodayDate } from "../utils/nutritionTracker";
import { unitInfo, amountLooksWrong, AMOUNT_LOOKS_WRONG } from "../utils/units";
import { foodIcon } from "../utils/foodIcon";
import { parseServing, buildLabel, unitsFor, rescale, stepFor, deleteQuestion } from "../utils/entryScale";

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";
const field = "w-full rounded-xl bg-white px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800";
const MACROS = [
  { key: "protein", label: "Protein", bar: "bg-emerald-500" },
  { key: "carbs", label: "Carbs", bar: "bg-amber-400" },
  { key: "fat", label: "Fat", bar: "bg-rose-400" },
  { key: "fiber", label: "Fiber", bar: "bg-lime-500" },
];
const unitLabel = (u) => (u === "serving" ? "serving" : unitInfo(u)?.label.toLowerCase() ?? u);

/**
 * Edit a logged food by how much you ate: change the amount (or its unit) and the calories, protein, carbs, fat and fiber
 * follow, worked out here from the entry's own data (no AI call). The meal and day can be changed too. The food itself cannot:
 * to change it, delete the entry and add a new one. onSave({ dish, nutrition, meal, date }) returns false when saving failed.
 */
export default function FoodEditSheet({ entry, onClose, onSave, onDelete = null, saving = false }) {
  const parsed = useMemo(() => parseServing(entry?.dish), [entry]);
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState("serving");
  const [meal, setMeal] = useState("");
  const [date, setDate] = useState("");
  const [saveFailed, setSaveFailed] = useState(false); // the last Save did not go through

  useEffect(() => {
    if (!entry) return;
    setQuantity(parsed.quantity); setUnit(parsed.unit); setMeal(entry.meal || ""); setDate(entry.date || "");
    setSaveFailed(false);
  }, [entry, parsed]);

  const units = entry ? unitsFor(entry, parsed) : [];
  const name = parsed.name;
  const nutrition = entry ? rescale(entry, parsed, quantity, unit) : null;
  const tooMuch = Boolean(nutrition) && amountLooksWrong(entry, quantity, unit, nutrition);
  const today = getTodayDate();
  const valid = Boolean(entry) && name.trim() && date && date <= today && nutrition && !tooMuch; // a day after today is never saved
  const stepUp = stepFor(unit, quantity, 1);
  const stepDown = stepFor(unit, quantity, -1);
  const setQ = (q) => setQuantity(Math.min(5000, Math.max(0, Math.round(q * 100) / 100)));

  const changeUnit = (u) => {
    // Keep the same weight when we can (1 piece of 50 g becomes 50 g), else the same number.
    const g = entry.per100g ? (unit === "g" || unit === "ml" ? 1 : Number(entry.unitGrams?.[unit])) : null;
    const to = u === "g" || u === "ml" ? 1 : Number(entry.unitGrams?.[u]);
    if (g && to) setQuantity(Math.round(((quantity * g) / to) * 100) / 100);
    setUnit(u);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaveFailed(false);
    const ok = await onSave({ dish: buildLabel(name.trim(), quantity, unit, parsed.ok), nutrition, meal: meal || undefined, date });
    if (ok === false) setSaveFailed(true); // the sheet stays open with the reason and a Try again
  };

  return (
    <Dialog open={Boolean(entry)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md max-h-[92dvh] overflow-y-auto grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        {entry && (
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
              <DialogTitle className="pr-9 text-left text-lg">Edit food</DialogTitle>
            </DialogHeader>

            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Food</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-2xl dark:bg-gray-800" aria-hidden>{foodIcon(name, entry.nutrition)}</span>
                <p data-testid="food-name" className="min-w-0 flex-1 break-words rounded-xl bg-white px-3 py-2.5 text-base dark:bg-gray-800">{name}</p>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">To change the food, delete this entry and add a new one.</p>
            </div>

            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">How much</p>
              <div className="mt-1 flex items-center justify-center gap-4">
                <button type="button" onClick={() => setQ(quantity - stepDown)} disabled={quantity - stepDown <= 0} aria-label="Less" className={roundBtn}><Minus size={16} /></button>
                <input type="number" inputMode="decimal" min="0" step="any" value={quantity} onChange={(e) => setQ(Number(e.target.value))} aria-label="Amount"
                  className="w-24 rounded-xl bg-white py-2 text-center text-3xl font-semibold tabular-nums outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800" />
                <button type="button" onClick={() => setQ(quantity + stepUp)} aria-label="More" className={roundBtn}><Plus size={16} /></button>
              </div>
              {units.length > 1 ? (
                <div className="mt-2 flex flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="Unit">
                  {units.map((u) => (
                    <button key={u} type="button" role="radio" aria-checked={u === unit} onClick={() => changeUnit(u)}
                      className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${u === unit ? "bg-blue-600 text-white" : "bg-white text-gray-600 dark:bg-gray-800 dark:text-gray-300"}`}>{unitLabel(u)}</button>
                  ))}
                </div>
              ) : <p className="mt-1 text-center text-sm text-gray-500 dark:text-gray-400">{unitLabel(unit)}</p>}
            </div>

            {/* Follows the amount above */}
            <div className="rounded-2xl bg-white p-4 dark:bg-gray-800" aria-live="polite">
              <p className="flex items-baseline gap-1.5"><b className="text-3xl tabular-nums">{nutrition ? Math.round(nutrition.calories || 0).toLocaleString() : "–"}</b><span className="text-sm text-gray-500 dark:text-gray-400">kcal for this amount</span></p>
              {nutrition && (
                <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                  {MACROS.map((m) => (
                    <div key={m.key}>
                      <div className={`mx-auto h-1 w-8 rounded-full ${m.bar}`} />
                      <p className="mt-1 text-base font-semibold tabular-nums">{Math.round((Number(nutrition[m.key]) || 0) * 10) / 10}<span className="text-xs font-normal text-gray-500"> g</span></p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">{m.label}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Meal</p>
              <div className="mt-1 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Meal">
                {MEALS.map((m) => (
                  <button key={m.key} type="button" role="radio" aria-checked={meal === m.key} onClick={() => setMeal(m.key)}
                    className={`rounded-xl py-2 text-sm font-medium ${meal === m.key ? "bg-blue-600 text-white" : "bg-white text-gray-600 dark:bg-gray-800 dark:text-gray-300"}`}>{m.label}</button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400">
              Day
              <input type="date" className={`${field} mt-1`} value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
              {date > today && <span role="alert" className="mt-1 block text-xs text-rose-600">Pick today or an earlier day.</span>}
              {tooMuch && <span role="alert" className="mt-1 block text-xs text-rose-600">{AMOUNT_LOOKS_WRONG}</span>}
            </label>

            {onDelete && (
              <button type="button" disabled={saving}
                onClick={() => { if (window.confirm(deleteQuestion(entry))) onDelete(entry); }}
                className="h-11 w-full rounded-2xl text-sm font-semibold text-red-600 active:scale-[0.98] disabled:opacity-50 dark:text-red-400">Delete</button>
            )}
            {saveFailed && (
              <div role="alert" aria-live="assertive" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-900/20 dark:text-rose-200">
                <p>Couldn't save that change. Check your connection and try again.</p>
                <button type="submit" disabled={saving} className="mt-2 inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-semibold text-blue-700 active:scale-95 disabled:opacity-60 dark:bg-gray-800 dark:text-blue-300">{saving ? "Saving…" : "Try again"}</button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onClose} disabled={saving} className="h-12 rounded-2xl bg-white font-semibold text-gray-800 active:scale-[0.98] dark:bg-gray-800 dark:text-gray-100">Cancel</button>
              <button type="submit" disabled={!valid || saving} aria-describedby={!valid ? "save-reason" : undefined} className="h-12 rounded-2xl bg-blue-600 font-semibold text-white active:scale-[0.98] disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
            </div>
            {!valid && <p id="save-reason" className="-mt-2 text-center text-xs text-gray-600 dark:text-gray-300">{!date ? "Pick a day to save." : date > today ? "Pick today or an earlier day." : tooMuch ? AMOUNT_LOOKS_WRONG : "Enter an amount to save."}</p>}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
