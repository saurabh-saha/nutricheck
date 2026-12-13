import { useMemo, useState } from "react";
import { Search, ChevronDown, Plus, HeartPulse } from "lucide-react";
import { ResultRow } from "./ResultsBlock";
import FoodFocus from "./FoodFocus";
import { allRows, filterRows, groupRows, groupOpenByDefault, startFilter, filterHint, rememberFilter, rememberedFilter } from "../../utils/health/results";

const card = "rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70";
const primary = "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white active:scale-[0.98]";

/** Before the first report: what this is and one button. No empty sections. */
export function EmptyHealth({ onAdd }) {
  return (
    <section className={`${card} space-y-3 text-center`}>
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-500 text-white"><HeartPulse size={24} aria-hidden /></span>
      <h2 className="text-lg font-semibold">Food tips from your lab results</h2>
      <p className="text-sm text-gray-600 dark:text-gray-300">Add the results of a blood test. We show where each value sits, suggest foods that fit, and keep your reports private in your account.</p>
      <button type="button" onClick={onAdd} className={primary}><Plus size={16} aria-hidden /> Add results</button>
    </section>
  );
}

const FILTERS = [["all", "All"], ["out", "Out of range"], ["in", "In range"]];

/** Every marker by panel: search, All / Out of range / In range, collapsible groups, tap a row for its trend and to edit. */
export function ResultsTab({ markers, notices, onOpen }) {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => allRows(markers, notices), [markers, notices]);
  // Opens on "Out of range" (or the last filter chosen this session); with nothing out of range it opens on "All".
  const [chosen, setChosen] = useState(() => rememberedFilter());
  const filter = startFilter(rows, chosen);
  const setFilter = (id) => { setChosen(id); rememberFilter(id); };
  const outN = rows.filter((r) => r.outOfRange).length;
  const hint = filterHint(rows, filter);
  const groups = useMemo(() => groupRows(filterRows(rows, { query, filter })), [rows, query, filter]);
  const [closed, setClosed] = useState({}); // group label -> open (true) or closed (false) after a tap; empty on load
  const searching = query.trim() !== ""; // only typed text keeps groups open; nothing is remembered or auto-opened on load
  const isOpen = (g) => closed[g.label] ?? groupOpenByDefault(g, { searching });
  const allOpen = groups.length > 0 && groups.every(isOpen);
  const setAll = (v) => setClosed(Object.fromEntries(groups.map((g) => [g.label, v])));
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search results" aria-label="Search results" className="min-h-11 w-full rounded-2xl border border-gray-200 bg-white pl-9 pr-3 text-sm dark:border-gray-700 dark:bg-gray-900" />
      </div>
      {rows.length > 0 && outN === 0 && <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Everything is in range.</p>}
      <div className="flex gap-1.5" role="radiogroup" aria-label="Filter">
        {FILTERS.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={filter === id} onClick={() => setFilter(id)} className={`min-h-10 rounded-full px-3 text-xs font-medium ${filter === id ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{label}</button>)}
      </div>
      <p className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-gray-600 dark:text-gray-300">
        <span>{hint && <>{hint.text} <button type="button" onClick={() => setFilter("all")} className="min-h-11 font-semibold text-blue-600 underline dark:text-blue-400">{hint.action}</button></>}</span>
        {groups.length > 0 && <button type="button" onClick={() => setAll(!allOpen)} className="min-h-11 font-semibold text-blue-600 underline dark:text-blue-400">{allOpen ? "Collapse all" : "Expand all"}</button>}
      </p>
      {groups.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Nothing matches.</p>}
      {groups.map((g) => {
        const outN = g.rows.filter((r) => r.outOfRange).length;
        const open = isOpen(g);
        return (
          <section key={g.label} className="rounded-2xl bg-white px-3 dark:bg-gray-900/60">
            <button type="button" onClick={() => setClosed((c) => ({ ...c, [g.label]: !open }))} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              <span>{g.label} ({g.rows.length}){outN > 0 && <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">{outN} out</span>}</span>
              <ChevronDown size={14} className={`shrink-0 transition ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {open && <ul className="divide-y divide-gray-100 pb-1 dark:divide-gray-800">{g.rows.map((r) => <ResultRow key={r.key + r.name} row={r} onOpen={onOpen} />)}</ul>}
          </section>
        );
      })}
    </div>
  );
}

/** The food tab: tappable focus rows with foods to add. */
export function FoodTab({ guidance, onAdd, openId, today, supplements }) {
  return (
    <div className="space-y-3">
      {guidance.cards.length === 0
        ? <p className={`${card} text-sm text-gray-600 dark:text-gray-300`}>Nothing in your results needs a food change from the checks we do.</p>
        : <FoodFocus key={openId || "none"} guidance={guidance} onAdd={onAdd} openId={openId} today={today} />}
      {supplements && <ul className="space-y-1.5">{supplements}</ul>}
    </div>
  );
}
