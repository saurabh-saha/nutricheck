import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { domainLabel } from "../schema.js";

const field = "w-full rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900";
const LABELS = { grams: "Weight (g)", calories: "Calories", protein: "Protein (g)", carbs: "Carbs (g)", fat: "Fat (g)", minutes: "Minutes", ml: "Water (ml)", name: "Name" };

// A number box that lets you clear and retype; it only reports values that make sense.
function NumField({ label, value, onCommit, disabled }) {
  const [text, setText] = useState(String(value));
  useEffect(() => { if (Number(text) !== Number(value)) setText(String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="block text-xs text-gray-500 dark:text-gray-400">{label}
      <input inputMode="decimal" className={`mt-0.5 ${field} text-gray-900 dark:text-gray-100`} value={text} disabled={disabled}
        onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value.trim() !== "" && Number.isFinite(n) && n > 0) onCommit(n); }} />
    </label>
  );
}

/** The structured entry the assistant proposes: every field can be changed before it is saved. */
export default function ProposalCard({ message, chat }) {
  const { proposal } = message;
  const { entry, domain, status, saving } = proposal;
  const locked = Boolean(status) || saving;
  const edit = (f, v) => chat.edit(message.id, f, v);
  const nums = proposal.editable.filter((f) => f !== "name" && f !== "intensity");

  return (
    <div className="mt-2 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800" aria-label={`${domainLabel(domain)} entry`}>
      {proposal.editable.includes("name") && (
        <label className="mb-2 block text-xs text-gray-500 dark:text-gray-400">{LABELS.name}
          <input className={`mt-0.5 ${field} text-gray-900 dark:text-gray-100`} value={entry.name} disabled={locked} onChange={(e) => edit("name", e.target.value)} />
        </label>
      )}
      <div className={`grid gap-2 ${nums.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
        {nums.map((f) => <NumField key={f} label={LABELS[f]} value={entry[f]} disabled={locked} onCommit={(n) => edit(f, n)} />)}
      </div>
      {proposal.editable.includes("intensity") && (
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Intensity">
          {["light", "moderate", "hard"].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={entry.intensity === i} disabled={locked} onClick={() => edit("intensity", i)}
              className={`min-h-9 flex-1 rounded-full px-3 text-sm font-medium capitalize ${entry.intensity === i ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}`}>{i}</button>
          ))}
        </div>
      )}
      {domain === "nutrition" && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Change the weight and calories follow.</p>}
      {proposal.note && <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">{proposal.note}</p>}
      {status === "saved" ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400"><Check size={16} aria-hidden /> Added</p>
      ) : status === "cancelled" ? (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Not added</p>
      ) : (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={saving} onClick={() => chat.confirm(message.id)} className="min-h-11 flex-1 rounded-2xl bg-blue-600 px-4 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-60">{saving ? "Adding…" : "Add to my log"}</button>
          <button type="button" disabled={saving} onClick={() => chat.cancel(message.id)} className="min-h-11 rounded-2xl px-4 text-sm font-medium text-gray-600 dark:text-gray-300">Not this</button>
        </div>
      )}
    </div>
  );
}
