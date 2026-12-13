import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { History, Scale } from "lucide-react";
import { historyPath } from "../routes";
import { Card, NumberTile } from "./GoalParts";
import ProfileChangeDialog from "./ProfileChangeDialog";
import { implausible, impactText, combinedImpactText, weightJumpLine } from "../utils/profileImpact";
import { useUnsavedWarning } from "../hooks/useUnsavedWarning";

const FIELDS = ["weight", "height", "age"];
const NOT_SAVED = "Not saved yet";

/** Small link to the Weight tab of History: every check-in, no day filter (F-731). */
const HistoryLink = () => (
  <Link to={historyPath("weight")} aria-label="Open weight history" data-testid="weight-history-link"
    className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400"><History size={13} aria-hidden /> Weight history</Link>
);

/**
 * The "You" card (F-727), the one place weight, height, age and sex are edited. Nothing is saved until "Save changes": edits stay drafts,
 * an action row slides in with Save changes and Cancel, and Save asks once (one combined dialog, with before/after numbers) only when
 * derived numbers change. Enter in a number box = Save changes; Esc or Cancel puts every field back; leaving with edits asks first.
 * saved: { weight, height, age, sex }; impactOf(patch) -> { rows, ... }; onSave(patch) writes and saves.
 */
export default function ProfileFields({ saved, impactOf, onSave, saving = false, right, hint, weightRef, highlightWeight = false, weightLock = null }) {
  const base = useMemo(() => ({ weight: String(saved.weight ?? ""), height: String(saved.height ?? ""), age: String(saved.age ?? ""), sex: saved.sex }), [saved.weight, saved.height, saved.age, saved.sex]);
  const [draft, setDraft] = useState(base);
  const [resetKey, setResetKey] = useState(0); // remounts the number boxes so their own text goes back too
  const [change, setChange] = useState(null);
  useEffect(() => { setDraft(base); setResetKey((k) => k + 1); }, [base]); // saved values moved (a save, or loading): drafts follow

  const changed = {};
  for (const f of FIELDS) changed[f] = draft[f].trim() !== base[f].trim() && !(draft[f].trim() !== "" && Number(draft[f]) === Number(base[f]));
  changed.sex = draft.sex !== base.sex;
  const dirty = Object.values(changed).some(Boolean);
  const problems = FIELDS.filter((f) => changed[f]).map((f) => (draft[f].trim() === "" ? `${f[0].toUpperCase()}${f.slice(1)} can't be empty. Enter a number or Cancel.` : implausible(f, draft[f]))).filter(Boolean);
  useUnsavedWarning(dirty, "Discard changes? Your edits to weight, height, age or sex aren't saved.");

  const cancel = () => { setDraft(base); setResetKey((k) => k + 1); setChange(null); };
  const patchOf = () => Object.fromEntries([...FIELDS.filter((f) => changed[f]).map((f) => [f, Number(draft[f])]), ...(changed.sex ? [["sex", draft.sex]] : [])]);
  const requestSave = () => {
    if (!dirty || problems.length || change || saving) return;
    const patch = patchOf();
    const impact = impactOf(patch);
    const changes = Object.keys(patch).map((field) => ({ field, from: field === "sex" ? base.sex : Number(base[field]), to: patch[field] }));
    const jump = patch.weight !== undefined ? weightJumpLine(base.weight, patch.weight) : "";
    if (impact.rows.length === 0 && !jump) { onSave(patch); return; } // nothing derived changes: save directly
    const lines = changes.length === 1 ? impactText(changes[0].field, changes[0].from, changes[0].to, impact) : combinedImpactText(changes, impact);
    setChange({ patch, title: changes.length === 1 ? `Change ${changes[0].field}?` : "Save these changes?", problem: "", rows: impact.rows, lines: jump ? [jump, ...lines] : lines });
  };
  const apply = () => { onSave(change.patch); setChange(null); };
  const set = (f) => (v) => setDraft((d) => ({ ...d, [f]: String(v) }));

  return (
    <>
      <div onKeyDown={(e) => { if (e.key === "Escape" && dirty) { e.stopPropagation(); cancel(); } }}>
        <Card title="You" Icon={Scale}
          right={<span className="flex items-center gap-2">{dirty && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100" data-testid="not-saved">{NOT_SAVED}</span>}{right}</span>}>
          <div className="grid grid-cols-2 gap-2">
            <NumberTile key={`w${resetKey}`} label="Weight" unit="kg" value={draft.weight} onChange={set("weight")} onEnter={requestSave} inputRef={weightRef} field="weight" changed={changed.weight}
              hint={weightLock?.locked ? undefined : changed.weight ? NOT_SAVED : hint} highlight={highlightWeight} disabled={Boolean(weightLock?.locked)}
              footer={!weightLock?.locked && <HistoryLink />} />
            {weightLock?.locked && (
              <p className="col-span-2 -mt-1 flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-white px-3 py-1 text-xs text-gray-600 dark:bg-gray-900 dark:text-gray-300" data-testid="weight-lock-reason">
                <span>{weightLock.reason}</span>
                <span className="flex flex-wrap items-center gap-x-3"><HistoryLink /><Link to={historyPath("weight")} className="inline-flex min-h-11 items-center font-semibold text-blue-600 dark:text-blue-400">Fix last check-in</Link></span>
              </p>
            )}
            <NumberTile key={`h${resetKey}`} label="Height" unit="cm" value={draft.height} onChange={set("height")} onEnter={requestSave} field="height" changed={changed.height} hint={changed.height ? NOT_SAVED : undefined} />
            <NumberTile key={`a${resetKey}`} label="Age" unit="yrs" value={draft.age} onChange={set("age")} onEnter={requestSave} field="age" changed={changed.age} hint={changed.age ? NOT_SAVED : undefined} />
            <div className={`rounded-2xl bg-white p-3 dark:bg-gray-900 ${changed.sex ? "ring-2 ring-amber-400" : ""}`}>
              <span className="block text-xs text-gray-500 dark:text-gray-400">Sex</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="group" aria-label="Sex">
                {["female", "male"].map((s) => (
                  <button key={s} type="button" aria-pressed={draft.sex === s} onClick={() => setDraft((d) => ({ ...d, sex: s }))}
                    className={`rounded-lg py-1.5 text-sm font-medium capitalize ${draft.sex === s ? "bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-500"}`}>
                    {s}
                  </button>
                ))}
              </div>
              {changed.sex && <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-gray-400">{NOT_SAVED}</span>}
            </div>
          </div>
          {/* The action row grows in under the tiles; the card's own padding keeps the rest of the page from jumping when it closes. */}
          <div className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${dirty ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
            <div className="overflow-hidden">
              {dirty && (
                <div className="pt-3" data-testid="save-row">
                  {problems[0] && <p role="alert" className="mb-2 text-xs font-medium text-rose-600 dark:text-rose-400">{problems[0]}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={cancel} className="min-h-11 rounded-2xl bg-white px-3 font-semibold text-gray-800 active:scale-[0.98] dark:bg-gray-900 dark:text-gray-100">Cancel</button>
                    <button type="button" onClick={requestSave} disabled={problems.length > 0 || saving} className="min-h-11 rounded-2xl bg-blue-600 px-3 font-semibold text-white active:scale-[0.98] disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
      <ProfileChangeDialog change={change} onApply={apply} onKeep={() => setChange(null)} saving={saving} />
    </>
  );
}
