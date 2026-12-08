import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { NUTRIENTS, NUTRIENT_KEYS, WEEKDAYS, NEUTRAL_NOTE, IU_PER_UG, convertDose, fmtAmount, cleanSupplement } from "../../utils/health/supplements";

const field = "min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900";

/**
 * Add or edit a supplement: a name, the nutrient it gives, the dose per tablet or capsule, and the days. No advice about what to take:
 * the schedule is whatever the person enters.
 */
export default function SupplementSheet({ supp, nutrient: preset, presetName = "", onClose, onSave }) {
  const start = supp || { name: presetName, nutrient: preset || "vitaminD", dose: { amount: "", unit: NUTRIENTS[preset || "vitaminD"].units[0] }, schedule: { type: "daily", days: [] } };
  const [name, setName] = useState(start.name);
  const [nutrient, setNutrient] = useState(start.nutrient);
  const [amount, setAmount] = useState(start.dose.amount === "" ? "" : String(start.dose.amount));
  const [unit, setUnit] = useState(start.dose.unit);
  const [type, setType] = useState(start.schedule.type);
  const [days, setDays] = useState(start.schedule.days || []);
  const [time, setTime] = useState(start.time || "");
  const [email, setEmail] = useState(Boolean(start.emailReminder));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const info = NUTRIENTS[nutrient];
  const draft = { name, nutrient, dose: { amount: Number(amount), unit }, schedule: { type, days: type === "weekly" ? days.slice(0, 1) : days }, time, emailReminder: email, taken: supp?.taken, createdAt: supp?.createdAt };
  const valid = cleanSupplement(draft);
  const other = info.units.find((u) => u !== unit);
  const converted = nutrient === "vitaminD" && Number(amount) > 0 && other ? convertDose(Number(amount), unit, other, nutrient) : null;
  const toggleDay = (d) => setDays((cur) => (type === "weekly" ? [d] : cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  const pickNutrient = (n) => { setNutrient(n); if (!NUTRIENTS[n].units.includes(unit)) setUnit(NUTRIENTS[n].units[0]); };

  const save = async () => {
    if (!valid) return;
    setBusy(true); setError("");
    try { await onSave(valid, supp?.id); onClose(); } catch { setError("Couldn't save that. Please try again."); }
    setBusy(false);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[90dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">{supp ? "Edit supplement" : "Add a supplement"}</DialogTitle>
        </DialogHeader>
        <label className="block text-sm font-medium">Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="As on the label" className={`${field} mt-1`} />
        </label>
        <label className="block text-sm font-medium">Gives you
          <select value={nutrient} onChange={(e) => pickNutrient(e.target.value)} className={`${field} mt-1`}>{NUTRIENT_KEYS.map((k) => <option key={k} value={k}>{NUTRIENTS[k].label}</option>)}</select>
        </label>
        <div>
          <p className="text-sm font-medium">Per tablet or capsule{nutrient === "omega3" ? " (EPA + DHA from the label)" : ""}</p>
          <div className="mt-1 flex gap-2">
            <input inputMode="decimal" aria-label="Amount per tablet" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} placeholder="Amount" />
            <select aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={`${field} w-28`}>{info.units.map((u) => <option key={u}>{u}</option>)}</select>
          </div>
          {converted !== null && <p className="mt-1 text-xs text-gray-500 tabular-nums dark:text-gray-400">{fmtAmount(Number(amount))} {unit} = {fmtAmount(converted)} {other} (1 µg = {IU_PER_UG} IU)</p>}
        </div>
        <div>
          <p className="text-sm font-medium">When</p>
          <div className="mt-1 flex gap-1.5" role="radiogroup" aria-label="Schedule">
            {[["daily", "Daily"], ["weekly", "Weekly"], ["custom", "Chosen days"]].map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={type === id} onClick={() => { setType(id); if (id === "weekly") setDays((d) => d.slice(0, 1)); }}
                className={`min-h-10 rounded-full px-3 text-sm font-medium ${type === id ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{label}</button>
            ))}
          </div>
          {type !== "daily" && (
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={type === "weekly" ? "Weekday" : "Days"}>
              {WEEKDAYS.map((w, d) => <button key={w} type="button" aria-pressed={days.includes(d)} onClick={() => toggleDay(d)} className={`min-h-10 min-w-10 rounded-full px-2.5 text-sm font-medium ${days.includes(d) ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{w}</button>)}
            </div>
          )}
        </div>
        <label className="block text-sm font-medium">Time of day <span className="font-normal text-gray-500 dark:text-gray-400">(optional)</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${field} mt-1`} />
        </label>
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} className="mt-1 h-4 w-4" />
          <span><span className="font-medium">Email me on due days</span><span className="block text-xs text-gray-600 dark:text-gray-300">Off by default. Email reminders are not switched on yet; this saves your choice for when they are.</span></span>
        </label>
        <p className="text-xs text-gray-600 dark:text-gray-300">{NEUTRAL_NOTE} NutriCheck only keeps a record; it does not suggest or change any dose.</p>
        {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
        <button type="button" onClick={save} disabled={busy} aria-disabled={!valid}
          className={`min-h-12 w-full rounded-2xl px-4 text-sm font-semibold text-white ${valid ? "bg-rose-500 active:scale-[0.98]" : "bg-gray-400"}`}>{busy ? "Saving…" : "Save"}</button>
        {!valid && <p className="text-xs text-gray-500 dark:text-gray-400" role="status">{!name.trim() ? "Add a name." : !(Number(amount) > 0) ? "Add the amount per tablet." : type !== "daily" && days.length === 0 ? "Pick the day or days." : ""}</p>}
      </DialogContent>
    </Dialog>
  );
}
