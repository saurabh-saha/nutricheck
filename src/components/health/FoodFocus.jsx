import { useState } from "react";
import { Stethoscope, ChevronDown } from "lucide-react";
import { TAGS } from "../../utils/health/foodTags";
import { compactRows } from "../../utils/health/summary";
import { reasonChip } from "../../utils/health/results";
import { EditValue } from "./ResultsBlock";
import Suggestions from "./Suggestions";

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

/** Severe results: always visible, one muted-red line each, naming the marker. */
export function SevereLines({ notices, onEdit }) {
  return notices.filter((n) => n.level === "severe").map((n) => (
    <div key={n.marker.key + n.marker.name} role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-900/20 dark:text-rose-100">
      <p className="flex gap-2"><Stethoscope size={18} className="mt-0.5 shrink-0" aria-hidden />{n.text}</p>
      <EditValue marker={n.marker} onEdit={onEdit} />
    </div>
  ));
}

/** The one accordion row of the Food page: title, a short chip line and a chevron; opens in place. Used by the food focuses, My supplements and the doctor ideas. */
export function AccordionRow({ title, chips, open, onToggle, children, label, id }) {
  return (
    <li id={id} className="rounded-2xl bg-white dark:bg-gray-900/60">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-label={label} className="flex min-h-12 w-full items-start gap-2 rounded-2xl p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold">{title}</span>
          {chips && <span className="mt-1 block">{chips}</span>}
        </span>
        <ChevronDown size={16} className={`mt-1 shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="space-y-2 px-3 pb-3">{children}</div>}
    </li>
  );
}

/** A plain chip line for rows that are not food focuses ("None yet", "2 to ask your doctor about", the supplements logged). */
export function TextChips({ items }) {
  return <span className="flex flex-wrap gap-1">{items.map((t) => <span key={t} className={chip("bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200")}>{t}</span>)}</span>;
}

/** One food focus: title and chips. Opens to foods to add, a "Why" toggle with the markers, and foods to go easy on. */
export function FocusRow({ c, open, onToggle, onAdd, today }) {
  const [why, setWhy] = useState(false);
  return (
    <AccordionRow title={c.title} chips={<Chips chips={compactRows([c], { rows: 1 })[0].chips} />} open={open} onToggle={onToggle}>
      {c.notes[0] && <p className="text-xs text-gray-600 dark:text-gray-300">{c.notes[0]}</p>}
      <button type="button" onClick={() => setWhy((w) => !w)} aria-expanded={why} className="flex min-h-11 items-center gap-1 text-xs font-semibold text-gray-700 dark:text-gray-200">Why <ChevronDown size={12} className={`transition ${why ? "rotate-180" : ""}`} aria-hidden /></button>
      {why && <div className="flex flex-wrap gap-1">{c.reasons.map((r) => <span key={r.why} className={chip("bg-gray-100 text-gray-700 tabular-nums dark:bg-gray-800 dark:text-gray-200")} title={r.why}>{reasonChip(r.marker, r.dir)}</span>)}</div>}
      <Suggestions card={c} onAdd={onAdd} today={today} />
    </AccordionRow>
  );
}

/** The Food focus tab: one tappable row per food focus, one open at a time. */
export default function FoodFocus({ guidance, onAdd, openId: initial = null, today }) {
  const [openId, setOpenId] = useState(initial);
  return (
    <ul className="space-y-1.5">
      {guidance.cards.map((c) => <FocusRow key={c.id} c={c} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)} onAdd={onAdd} today={today} />)}
    </ul>
  );
}
