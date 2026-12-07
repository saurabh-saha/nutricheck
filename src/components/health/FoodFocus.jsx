import { useState } from "react";
import { Stethoscope, ChevronDown } from "lucide-react";
import { TAGS } from "../../utils/health/foodTags";
import { compactRows } from "../../utils/health/summary";
import { reasonChip } from "../../utils/health/results";
import { DOCTOR_NOTES_ID, OTHER_RESULTS_ID } from "../../utils/health/routes";
import { ResultsBlock, EditValue } from "./ResultsBlock";

const chip = (tone) => `rounded-full px-2 py-0.5 text-xs font-medium ${tone}`;
const MORE = "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200";
const LESS = "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200";

/** Short chips for one focus: what to eat more of (green) and go easy on (amber). */
export function Chips({ chips }) {
  return (
    <span className="flex flex-wrap gap-1">
      {chips.map((c) => <span key={c.kind + c.tag} aria-label={`${c.kind === "more" ? "More" : "Go easy"}: ${TAGS[c.tag]}`} className={chip(c.kind === "more" ? MORE : LESS)}>{c.kind === "less" ? "Less " : ""}{TAGS[c.tag]}</span>)}
    </span>
  );
}

// Severe results: always visible, one muted-red line each, naming the marker.
function SevereLines({ notices, onEdit }) {
  return notices.filter((n) => n.level === "severe").map((n) => (
    <div key={n.marker.key + n.marker.name} role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-900/20 dark:text-rose-100">
      <p className="flex gap-2"><Stethoscope size={18} className="mt-0.5 shrink-0" aria-hidden />{n.text}</p>
      <EditValue marker={n.marker} onEdit={onEdit} />
    </div>
  ));
}

/** One food focus: title and chips; opens to one line of advice and a "Why" toggle that lists the markers as short chips. */
function FocusCard({ c, open, onToggle }) {
  const [why, setWhy] = useState(false);
  return (
    <li className="rounded-2xl bg-white dark:bg-gray-900/60">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-12 w-full items-start gap-2 p-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{c.title}</span>
          <span className="mt-1 block"><Chips chips={compactRows([c], { rows: 1 })[0].chips} /></span>
        </span>
        <ChevronDown size={16} className={`mt-1 shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          {c.notes[0] && <p className="text-xs text-gray-600 dark:text-gray-300">{c.notes[0]}</p>}
          <button type="button" onClick={() => setWhy((w) => !w)} aria-expanded={why} className="flex min-h-9 items-center gap-1 text-xs font-semibold text-gray-700 dark:text-gray-200">Why <ChevronDown size={12} className={`transition ${why ? "rotate-180" : ""}`} aria-hidden /></button>
          {why && <div className="flex flex-wrap gap-1">{c.reasons.map((r) => <span key={r.why} className={chip("bg-gray-100 text-gray-700 tabular-nums dark:bg-gray-800 dark:text-gray-200")} title={r.why}>{reasonChip(r.marker, r.dir)}</span>)}</div>}
        </div>
      )}
    </li>
  );
}

/**
 * The Food focus section of the Health page: severe results, the doctor list (food-related markers), one card per food focus, and the
 * other results (blood-count items and the like) in their own collapsed block. `arrived` opens the sections for a link with a #section.
 */
export default function FoodFocus({ guidance, onEdit, arrived, highlight }) {
  const [openId, setOpenId] = useState(arrived ? guidance.cards[0]?.id ?? null : null);
  const r = guidance.results;
  const otherN = r.other.reduce((s, g) => s + g.rows.length, 0);
  return (
    <div className="space-y-2">
      <SevereLines notices={guidance.notices} onEdit={onEdit} />
      <ResultsBlock id={DOCTOR_NOTES_ID} title="Worth mentioning to your doctor" groups={r.food} check={r.check} onEdit={onEdit}
        note={`These are outside the usual range. Worth mentioning at your next visit; food alone can't explain or fix them.${otherN ? ` ${otherN} more with no food link are under Other results below.` : ""}`}
        defaultOpen={arrived === DOCTOR_NOTES_ID} highlight={highlight === DOCTOR_NOTES_ID} />
      <ul className="space-y-1.5">
        {guidance.cards.map((c) => <FocusCard key={c.id} c={c} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)} />)}
      </ul>
      <ResultsBlock id={OTHER_RESULTS_ID} title="Other results to mention to your doctor" groups={r.other} onEdit={onEdit}
        note="These have no food link, so no food advice is given. They are outside the usual range and worth a mention at your next visit."
        defaultOpen={arrived === OTHER_RESULTS_ID} highlight={highlight === OTHER_RESULTS_ID} />
    </div>
  );
}
