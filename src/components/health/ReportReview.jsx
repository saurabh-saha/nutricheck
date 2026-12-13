import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { cleanMarker, withFlag, validDate, keyFor } from "../../utils/health/markers";
import { consistencyIssues } from "../../utils/health/consistency";
import Disclaimer from "./Disclaimer";

const FLAG_STYLE = {
  low: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  high: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
  normal: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  unknown: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};
const field = "min-h-10 w-full rounded-xl border border-gray-200 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900";
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const numText = (v) => (v == null ? "" : String(v));
const strictNum = (t) => { const x = String(t).replace(/,/g, "").trim(); return /^[-+]?\d*\.?\d+$/.test(x) ? Number(x) : null; };
const validValue = (r) => Number.isFinite(r.value) && r.value >= 0;
const toNum = (t) => { const n = parseFloat(String(t).replace(/,/g, "")); return Number.isFinite(n) ? n : null; };

/** Review sheet: every extracted value can be corrected, removed or added to before saving. The flag follows the numbers. */
export default function ReportReview({ open, draft, onClose, onSave, saving }) {
  const [date, setDate] = useState(draft?.date || "");
  const [rows, setRows] = useState(() => (draft?.markers || []).map((m, i) => ({ ...m, _id: i, vText: numText(m.value) })));
  const [confirmed, setConfirmed] = useState(false);

  const update = (id, patch) => setRows((rs) => rs.map((r) => (r._id === id ? withFlag({ ...r, ...patch }) : r)));
  const add = () => setRows((rs) => [...rs, { _id: Date.now(), key: "other:new", name: "", value: null, vText: "", unit: "", low: null, high: null, flag: "unknown" }]);
  const issues = consistencyIssues(rows.map((r) => ({ ...r, key: keyFor(r.name) })));
  const problems = [];
  if (!validDate(date)) problems.push("Pick the date the sample was taken.");
  else if (date > todayStr()) problems.push("The sample date cannot be after today.");
  if (!rows.length) problems.push("Add at least one result.");
  if (rows.some((r) => !r.name.trim())) problems.push("Every result needs a name.");
  if (rows.some((r) => !validValue(r))) problems.push("Every value must be a number, zero or more. Fix the marked values.");
  if (!confirmed) problems.push("Tick the box to say you checked the values.");

  const save = () => {
    const markers = rows.map((r) => cleanMarker({ name: r.name, value: r.value, unit: r.unit, low: r.low, high: r.high })).filter(Boolean);
    onSave({ date, lab: draft?.lab || null, markers });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[92dvh] w-full max-w-lg grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Check your results</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-gray-600 dark:text-gray-300">Pasted text can be wrong. Compare each line with your paper copy and fix anything that is wrong. Nothing is saved until you press Save.</p>

        <label className="block text-sm font-medium">Date of the test
          <input type="date" max={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} className={`${field} mt-1`} />
        </label>

        {issues.some((i) => i.length) && <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100" role="status">{issues.filter((i) => i.length).length} value(s) need a check. They are marked below and are not used for any warning until they look right.</p>}
        <ul className="space-y-2">
          {rows.map((r, idx) => (
            <li key={r._id} className="space-y-2 rounded-2xl bg-white p-3 dark:bg-gray-800">
              <div className="flex items-center gap-2">
                <input aria-label="Test name" value={r.name} onChange={(e) => update(r._id, { name: e.target.value })} className={`${field} font-medium`} placeholder="Test name" />
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium capitalize ${FLAG_STYLE[r.flag]}`}>{r.flag}</span>
                <button type="button" aria-label={`Remove ${r.name || "this result"}`} onClick={() => setRows((rs) => rs.filter((x) => x._id !== r._id))} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-gray-500 active:bg-gray-100 dark:active:bg-gray-700"><Trash2 size={16} /></button>
              </div>
              {!validValue(r) && <p className="rounded-xl bg-rose-50 p-2 text-xs text-rose-900 dark:bg-rose-900/20 dark:text-rose-100" role="alert">The value must be a number, zero or more.</p>}
              {validValue(r) && issues[idx]?.length > 0 && <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">Check this value: {issues[idx][0]}</p>}
              <div className="grid grid-cols-4 gap-2 text-xs text-gray-500 dark:text-gray-400">
                <label>Value<input inputMode="decimal" aria-label={`${r.name} value`} value={r.vText} onChange={(e) => update(r._id, { vText: e.target.value, value: strictNum(e.target.value) })} aria-invalid={!validValue(r)} className={field} /></label>
                <label>Unit<input aria-label={`${r.name} unit`} value={r.unit} onChange={(e) => update(r._id, { unit: e.target.value })} className={field} /></label>
                <label>Low<input inputMode="decimal" aria-label={`${r.name} range low`} value={numText(r.low)} onChange={(e) => update(r._id, { low: toNum(e.target.value) })} className={field} /></label>
                <label>High<input inputMode="decimal" aria-label={`${r.name} range high`} value={numText(r.high)} onChange={(e) => update(r._id, { high: toNum(e.target.value) })} className={field} /></label>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={add} className="flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-gray-300 text-sm font-medium dark:border-gray-600"><Plus size={16} /> Add a result</button>

        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 h-4 w-4" />I checked these values against my report.</label>
        <Disclaimer />
        {problems.length > 0 && <p className="text-xs text-gray-500 dark:text-gray-400" role="status">{problems[0]}</p>}
        <button type="button" disabled={saving} onClick={() => (problems.length ? null : save())} aria-disabled={problems.length > 0}
          className={`min-h-11 w-full rounded-2xl px-4 py-3 text-sm font-semibold text-white ${problems.length ? "bg-gray-400" : "bg-emerald-600 active:scale-[0.98]"}`}>
          {saving ? "Saving…" : "Save report"}
        </button>
      </DialogContent>
    </Dialog>
  );
}
