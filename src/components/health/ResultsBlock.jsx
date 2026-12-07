import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { healthEditLink } from "../../utils/health/routes";
import { countRows } from "../../utils/health/results";
import { ICONS, IMPACT_TONE } from "../../utils/health/markerIcons";

// "Edit this value": opens that marker's report for editing (directly on the Health page, from elsewhere through a link).
export function EditValue({ marker, onEdit }) {
  const cls = "inline-flex min-h-9 items-center text-xs font-semibold underline";
  if (onEdit) return <button type="button" onClick={() => onEdit(marker)} className={cls}>Edit this value</button>;
  return marker.reportId ? <Link to={healthEditLink(marker.reportId)} className={cls}>Edit this value</Link> : null;
}

// One accent for "mention to your doctor" (amber), muted red only for severe.
const TONE = { ok: { dot: "bg-emerald-600", chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" }, none: { dot: "bg-gray-400", chip: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300" }, severe: { dot: "bg-rose-600", chip: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" }, mention: { dot: "bg-amber-500", chip: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100" } };

/**
 * One result: an icon and impact word for the body area, the name, value and unit, a small bar showing where it sits against the usual
 * range, and a Low / High / In range chip. No sentences. With `onOpen` the row is a button that opens the explainer.
 */
export function ResultRow({ row, onOpen }) {
  const t = TONE[row.level] || TONE.mention;
  const info = row.info;
  const Icon = ICONS[info?.icon] || ICONS.CircleHelp;
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 items-start gap-2">
          <Icon size={16} className={`mt-0.5 shrink-0 ${IMPACT_TONE[info?.impact] || IMPACT_TONE.Other}`} role="img" aria-label={info?.impact || "Other"} />
          <span className="min-w-0"><span className="block truncate text-sm font-medium">{row.name}</span><span className={`block text-[11px] font-medium ${IMPACT_TONE[info?.impact] || IMPACT_TONE.Other}`}>{info?.impact || "Other"}</span></span>
        </span>
        <span className="shrink-0 text-sm font-semibold tabular-nums">{row.value.toLocaleString()} <span className="text-xs font-normal text-gray-500 dark:text-gray-400">{row.unit}</span></span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        {row.bar ? (
          <div className="relative h-1.5 min-w-0 flex-1 rounded-full bg-gray-200 dark:bg-gray-700" role="img" aria-label={`${row.name}: ${row.dir || "no range"}`}>
            <div className="absolute inset-y-0 rounded-full bg-emerald-300/70 dark:bg-emerald-700/60" style={{ left: `${row.bar.bandStart}%`, width: `${row.bar.bandEnd - row.bar.bandStart}%` }} />
            <div className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-gray-900 ${t.dot}`} style={{ left: `${row.bar.dot}%` }} />
          </div>
        ) : <div className="flex-1" />}
        {row.dir && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${t.chip}`}>{row.dir}</span>}
      </div>
      <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">{row.usual ? `Usual ${row.usual} ${row.unit}` : "No range given"}</p>
    </>
  );
  return (
    <li className="py-1">
      {onOpen
        ? <button type="button" onClick={() => onOpen(row)} aria-label={`${row.name}: what this means`} className="block min-h-12 w-full rounded-xl py-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">{body}</button>
        : <div className="py-1.5">{body}</div>}
    </li>
  );
}

function Group({ group, onOpen }) {
  const [open, setOpen] = useState(!group.collapsed);
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-9 w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        <span>{group.label}{group.collapsed || !open ? ` (${group.rows.length})` : ""}</span>
        <ChevronDown size={14} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <ul className="divide-y divide-gray-100 dark:divide-gray-800">{group.rows.map((r) => <ResultRow key={r.key + r.name} row={r} onOpen={onOpen} />)}</ul>}
    </div>
  );
}

/**
 * A collapsible block of results grouped by area. The doctor line is said ONCE, in the note under the title.
 * `check`: "check this value" notices, listed after the rows with an edit action.
 */
export function ResultsBlock({ id, title, note, groups, check = [], onEdit, onOpen, defaultOpen = false, highlight = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const n = countRows(groups);
  if (n === 0 && check.length === 0) return null;
  return (
    <section id={id} className={`rounded-2xl bg-white p-1 transition dark:bg-gray-900/60 ${highlight ? "ring-2 ring-amber-400" : ""}`} style={{ scrollMarginTop: "5rem" }}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl px-3 text-left text-sm font-semibold">
        <span>{title} ({n + check.length})</span>
        <ChevronDown size={16} className={`shrink-0 text-amber-700 transition dark:text-amber-300 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          <p className="text-xs text-gray-600 dark:text-gray-300">{note}</p>
          {groups.map((g) => <Group key={g.label} group={g} onOpen={onOpen} />)}
          {check.length > 0 && (
            <div>
              <p className="min-h-9 pt-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Check these values ({check.length})</p>
              <ul className="space-y-2 text-xs text-gray-700 dark:text-gray-200">
                {check.map((c) => <li key={c.marker.key + c.marker.name}>{c.text}<br /><EditValue marker={c.marker} onEdit={onEdit} /></li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
