import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { domainLabel } from "../schema.js";
import { entriesOf } from "../client.js";

const field = "w-full rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900";
const LABELS = { sets: "Sets", reps: "Reps", kg: "Weight (kg)", grams: "Weight (g)", calories: "Calories", protein: "Protein (g)", carbs: "Carbs (g)", fat: "Fat (g)", minutes: "Minutes", ml: "Water (ml)", name: "Name" };

// A number box that lets you clear and retype; it only reports values that make sense.
function NumField({ label, value, onCommit, disabled, allowZero = false, compact = false }) {
  const [text, setText] = useState(String(value));
  useEffect(() => { if (Number(text) !== Number(value)) setText(String(value)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="block text-xs text-gray-500 dark:text-gray-400">{compact ? <span className="sr-only">{label}</span> : label}
      <input inputMode="decimal" aria-label={label} className={`${compact ? "" : "mt-0.5"} ${field} text-gray-900 dark:text-gray-100`} value={text} disabled={disabled}
        onChange={(e) => { setText(e.target.value.replace(",", ".")); const n = Number(e.target.value.replace(",", ".")); if (e.target.value.trim() !== "" && Number.isFinite(n) && (n > 0 || (allowZero && n === 0))) onCommit(n); }} />
    </label>
  );
}

// Strength: one row per set (reps and kg), each editable, with sets that can be added or removed.
function SetRows({ entry, index, locked, chat, messageId }) {
  return (
    <div role="group" aria-label={`${entry.name} sets`}>
      <div className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2 px-0.5 text-xs text-gray-500 dark:text-gray-400"><span>Set</span><span>Reps</span><span>Weight (kg)</span><span /></div>
      {entry.sets.map((set, j) => (
        <div key={j} className="mt-1 grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2">
          <span className="text-sm tabular-nums text-gray-500">{j + 1}</span>
          <NumField compact label={`Set ${j + 1} reps`} value={set.reps} disabled={locked} onCommit={(n) => chat.editSet(messageId, index, j, "reps", Math.round(n))} />
          <NumField compact allowZero label={`Set ${j + 1} weight in kg`} value={set.kg} disabled={locked} onCommit={(n) => chat.editSet(messageId, index, j, "kg", n)} />
          <button type="button" aria-label={`Remove set ${j + 1}`} disabled={locked || entry.sets.length < 2} onClick={() => chat.removeSet(messageId, index, j)} className="grid h-8 w-8 place-items-center rounded-full text-gray-400 disabled:opacity-30"><X size={14} /></button>
        </div>
      ))}
      {!locked && entry.sets.length < 20 && <button type="button" onClick={() => chat.editSet(messageId, index, entry.sets.length, "reps", entry.sets.at(-1)?.reps ?? 10)} className="mt-2 text-sm font-medium text-blue-600 dark:text-blue-400">+ Add a set</button>}
    </div>
  );
}

function EntryFields({ proposal, entry, index, locked, edit, chat, messageId }) {
  const strength = Array.isArray(entry.sets);
  const nums = strength ? [] : proposal.editable.filter((f) => f !== "name" && f !== "intensity");
  return (
    <div>
      {proposal.editable.includes("name") && (
        <label className="mb-2 block text-xs text-gray-500 dark:text-gray-400">{LABELS.name}
          <input className={`mt-0.5 ${field} text-gray-900 dark:text-gray-100`} value={entry.name} disabled={locked} onChange={(e) => edit("name", e.target.value, index)} />
        </label>
      )}
      {strength ? <SetRows entry={entry} index={index} locked={locked} chat={chat} messageId={messageId} /> : (
        <div className={`grid gap-2 ${nums.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
          {nums.map((f) => <NumField key={f} label={LABELS[f]} value={entry[f]} disabled={locked} onCommit={(n) => edit(f, n, index)} />)}
        </div>
      )}
      {!strength && proposal.editable.includes("intensity") && (
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Intensity">
          {["light", "moderate", "hard"].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={entry.intensity === i} disabled={locked} onClick={() => edit("intensity", i, index)}
              className={`min-h-9 flex-1 rounded-full px-3 text-sm font-medium capitalize ${entry.intensity === i ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}`}>{i}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The structured entries the assistant proposes (one or several): every field of every item can be changed before anything is saved. */
export default function ProposalCard({ message, chat }) {
  const { proposal } = message;
  const { domain, status, saving } = proposal;
  const entries = entriesOf(proposal);
  const locked = Boolean(status) || saving;
  const edit = (f, v, i) => chat.edit(message.id, f, v, i);
  const kcal = domain === "nutrition" ? entries.reduce((n, e) => n + (e.calories || 0), 0) : 0;

  return (
    <div className="mt-2 rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800" aria-label={`${domainLabel(domain)} entry`}>
      {entries.map((entry, i) => (
        <div key={i} className={i ? "mt-3 border-t border-gray-100 pt-3 dark:border-gray-700" : ""}>
          {entries.length > 1 && <p className="mb-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400">Item {i + 1} of {entries.length}</p>}
          <EntryFields proposal={proposal} entry={entry} index={i} locked={locked} edit={edit} chat={chat} messageId={message.id} />
        </div>
      ))}
      {entries.length > 1 && kcal > 0 && <p className="mt-3 text-sm font-semibold tabular-nums">Total {kcal} kcal</p>}
      {domain === "nutrition" && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Change the weight and calories follow.</p>}
      {proposal.note && <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">{proposal.note}</p>}
      {status === "saved" ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400"><Check size={16} aria-hidden /> {entries.length > 1 ? `Added ${entries.length} items` : "Added"}</p>
      ) : status === "cancelled" ? (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Not added</p>
      ) : (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={saving} onClick={() => chat.confirm(message.id)} className="min-h-11 flex-1 rounded-2xl bg-blue-600 px-4 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-60">{saving ? "Adding…" : entries.length > 1 ? `Add all ${entries.length} to my log` : "Add to my log"}</button>
          <button type="button" disabled={saving} onClick={() => chat.cancel(message.id)} className="min-h-11 rounded-2xl px-4 text-sm font-medium text-gray-600 dark:text-gray-300">Not this</button>
        </div>
      )}
    </div>
  );
}
