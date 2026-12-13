import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { saveCheckIn } from "../utils/weightStore";
import { checkInProblem, dayKey, weekdayDate, CheckInLockedError } from "../utils/weightLog";
import { weightJumpLine } from "../utils/profileImpact";

/**
 * Weight check-in entry (F-730): a number prefilled with the last value, kg, the date (today, or the entry being fixed), Save and Cancel.
 * Checks the value is plausible; a change of more than 3 kg since the last check-in asks "Is this right?" first. fixDate = edit that entry.
 */
export default function WeightEntrySheet({ open, onClose, lastKg = "", fixDate = null, onSaved }) {
  const today = dayKey(new Date());
  const date = fixDate || today;
  const [text, setText] = useState(String(lastKg ?? ""));
  const [problem, setProblem] = useState("");
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setText(String(lastKg ?? "")); setProblem(""); setAsk(""); } }, [open, lastKg]);

  const commit = async () => {
    setBusy(true);
    try { await saveCheckIn(date, Number(text)); onSaved?.(); onClose(); }
    catch (e) { setProblem(e instanceof CheckInLockedError ? e.message : "Couldn't save. Please try again."); setAsk(""); }
    setBusy(false);
  };
  const submit = (e) => {
    e?.preventDefault();
    const bad = checkInProblem(date, text, today);
    if (bad) { setProblem(bad); setAsk(""); return; }
    const jump = fixDate ? "" : weightJumpLine(lastKg, Number(text));
    if (jump && !ask) { setProblem(""); setAsk(jump); return; }
    commit();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-sm rounded-2xl p-5">
        <DialogHeader>
          <DialogTitle className="text-left text-lg">{fixDate ? "Fix last check-in" : "Update weight"}</DialogTitle>
          <DialogDescription className="text-left">{fixDate ? `Correct your check-in from ${weekdayDate(fixDate)}.` : `Saved as your check-in for today, ${weekdayDate(today)}.`}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <label className="block rounded-2xl bg-gray-50 p-3 dark:bg-gray-800">
            <span className="block text-xs text-gray-500 dark:text-gray-400">Weight</span>
            <span className="mt-0.5 flex items-baseline gap-1">
              <input type="number" step="0.1" inputMode="decimal" autoFocus value={text} onChange={(e) => { setText(e.target.value); setAsk(""); setProblem(""); }} aria-label="Weight in kg"
                aria-invalid={Boolean(problem)} className="w-full min-w-0 bg-transparent text-2xl font-bold focus:outline-none" />
              <span className="text-sm text-gray-500">kg</span>
            </span>
            <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">Date: {fixDate ? weekdayDate(fixDate) : "Today"}</span>
          </label>
          {problem && <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">{problem}</p>}
          {ask && <p role="alert" className="text-sm font-medium text-amber-700 dark:text-amber-300">{ask}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onClose} className="min-h-11 rounded-2xl bg-gray-100 px-3 font-semibold text-gray-800 active:scale-[0.98] dark:bg-gray-700 dark:text-gray-100">Cancel</button>
            <button type="submit" disabled={busy} className="min-h-11 rounded-2xl bg-blue-600 px-3 font-semibold text-white active:scale-[0.98] disabled:opacity-50">{ask ? "Yes, save" : "Save"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
