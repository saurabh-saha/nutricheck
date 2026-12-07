import { useMemo, useState } from "react";
import { Search, ChevronDown, ChevronRight, ArrowUp, ArrowDown, Minus, PencilLine, Trash2, Plus, HeartPulse } from "lucide-react";
import Sparkline from "../Sparkline";
import { ResultRow, ResultsBlock, EditValue } from "./ResultsBlock";
import FoodFocus, { Chips, SevereLines } from "./FoodFocus";
import { allRows, filterRows, groupRows, countRows } from "../../utils/health/results";
import { compactRows } from "../../utils/health/summary";
import { trendOf } from "../../utils/health/markers";
import { DOCTOR_NOTES_ID, OTHER_RESULTS_ID } from "../../utils/health/routes";

const card = "rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70";
const primary = "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white active:scale-[0.98]";
const fmtDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Before the first report: what this is and one button. No empty sections. */
export function EmptyHealth({ onAdd, onDeleteAll }) {
  return (
    <section className={`${card} space-y-3 text-center`}>
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-500 text-white"><HeartPulse size={24} aria-hidden /></span>
      <h2 className="text-lg font-semibold">Food tips from your lab results</h2>
      <p className="text-sm text-gray-600 dark:text-gray-300">Add the results of a blood test. We show where each value sits, suggest foods that fit, and keep your reports private in your account.</p>
      <button type="button" onClick={onAdd} className={primary}><Plus size={16} aria-hidden /> Add results</button>
      <button type="button" onClick={onDeleteAll} className="min-h-10 text-xs font-medium text-gray-500 underline dark:text-gray-400">Delete my health data</button>
    </section>
  );
}

/** One screen: the latest report, three counts, the top two food focuses, and the Add button. No long lists. */
export function OverviewTab({ reports, markers, guidance, onAdd, onOpenFocus, goTo }) {
  const out = markers.filter((m) => m.flag === "low" || m.flag === "high").length;
  const inRange = markers.filter((m) => m.flag === "normal").length;
  const rows = compactRows(guidance.cards, { rows: 2 });
  const stat = (n, label, tab) => (
    <button type="button" onClick={() => goTo(tab)} className="min-h-16 rounded-2xl bg-white p-3 text-left active:scale-[0.98] dark:bg-gray-900/60">
      <span className="block text-2xl font-bold tabular-nums">{n}</span><span className="block text-xs text-gray-500 dark:text-gray-400">{label}</span>
    </button>
  );
  return (
    <div className="space-y-3">
      <section className={`${card} space-y-3`}>
        <p className="text-xs text-gray-500 dark:text-gray-400">Latest report: <b className="font-semibold text-gray-800 dark:text-gray-100">{fmtDate(reports[0].date)}</b>{reports.length > 1 ? ` · ${reports.length} saved` : ""}</p>
        <div className="grid grid-cols-3 gap-2">
          {stat(inRange, "in range", "results")}
          {stat(out, "out of range", "results")}
          {stat(guidance.cards.length, "food focuses", "food")}
        </div>
      </section>
      {rows.length > 0 && (
        <section className={`${card} space-y-1.5`}>
          <h2 className="text-sm font-semibold">Top food focuses</h2>
          <ul className="space-y-1.5">
            {rows.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => onOpenFocus(r.id)} className="flex min-h-12 w-full items-center gap-2 rounded-2xl bg-white p-3 text-left active:scale-[0.99] dark:bg-gray-900/60">
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{r.title}</span><span className="mt-1 block"><Chips chips={r.chips} /></span></span>
                  <ChevronRight size={16} className="shrink-0 text-gray-400" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button type="button" onClick={onAdd} className={primary}><Plus size={16} aria-hidden /> Add results</button>
    </div>
  );
}

const FILTERS = [["all", "All"], ["out", "Out of range"], ["in", "In range"]];

/** Every marker by panel: search, All / Out of range / In range, collapsible groups, tap a row for its trend and to edit. */
export function ResultsTab({ markers, reports, notices, onEdit }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [openKey, setOpenKey] = useState(null);
  const rows = useMemo(() => allRows(markers, notices), [markers, notices]);
  const groups = useMemo(() => groupRows(filterRows(rows, { query, filter })), [rows, query, filter]);
  const [closed, setClosed] = useState({}); // group label -> user toggled
  const searching = query.trim() !== "" || filter === "out";
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search results" aria-label="Search results" className="min-h-11 w-full rounded-2xl border border-gray-200 bg-white pl-9 pr-3 text-sm dark:border-gray-700 dark:bg-gray-900" />
      </div>
      <div className="flex gap-1.5" role="radiogroup" aria-label="Filter">
        {FILTERS.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={filter === id} onClick={() => setFilter(id)} className={`min-h-10 rounded-full px-3 text-xs font-medium ${filter === id ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{label}</button>)}
      </div>
      {groups.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Nothing matches.</p>}
      {groups.map((g) => {
        const open = closed[g.label] ?? (searching || !g.collapsed);
        return (
          <section key={g.label} className="rounded-2xl bg-white px-3 dark:bg-gray-900/60">
            <button type="button" onClick={() => setClosed((c) => ({ ...c, [g.label]: !open }))} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              <span>{g.label} ({g.rows.length})</span><ChevronDown size={14} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {open && (
              <ul className="divide-y divide-gray-100 pb-1 dark:divide-gray-800">
                {g.rows.map((r) => {
                  const t = trendOf(reports, r.key);
                  const Arrow = t.direction === "up" ? ArrowUp : t.direction === "down" ? ArrowDown : Minus;
                  return (
                    <ResultRow key={r.key + r.name} row={r} expanded={openKey === r.key + r.name} onToggle={() => setOpenKey(openKey === r.key + r.name ? null : r.key + r.name)}>
                      <div className="mb-2 flex items-center gap-3 rounded-xl bg-gray-50 p-2.5 text-xs dark:bg-gray-800/60">
                        {t.points.length > 1 ? <Sparkline values={t.points.map((p) => p.value)} verdict="none" width={72} height={28} /> : <span className="text-gray-500 dark:text-gray-400">One report so far.</span>}
                        {t.direction && <span className="flex items-center gap-1 tabular-nums text-gray-600 dark:text-gray-300"><Arrow size={12} aria-hidden />{t.direction === "same" ? "no change" : `${t.change > 0 ? "+" : ""}${Math.round(t.change * 100) / 100} since the last report`}</span>}
                        <span className="ml-auto"><EditValue marker={r.marker} onEdit={onEdit} /></span>
                      </div>
                    </ResultRow>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** The food tab: tappable focus rows with foods to add. */
export function FoodTab({ guidance, onAdd, openId }) {
  if (guidance.cards.length === 0) return <p className={`${card} text-sm text-gray-600 dark:text-gray-300`}>Nothing in your results needs a food change from the checks we do.</p>;
  return <FoodFocus key={openId || "none"} guidance={guidance} onAdd={onAdd} openId={openId} />;
}

/** Out-of-range results only, the doctor line said once, severe first. Blood-count style items sit in their own block here. */
export function DoctorTab({ guidance, onEdit, highlight }) {
  const r = guidance.results;
  const none = countRows(r.food) + countRows(r.other) + r.check.length === 0;
  return (
    <div className="space-y-2">
      <SevereLines notices={guidance.notices} onEdit={onEdit} />
      {none && <p className={`${card} text-sm text-gray-600 dark:text-gray-300`}>Nothing is outside the usual range by enough to mention.</p>}
      <ResultsBlock id={DOCTOR_NOTES_ID} title="Worth mentioning to your doctor" groups={r.food} check={r.check} onEdit={onEdit} defaultOpen highlight={highlight === DOCTOR_NOTES_ID}
        note="These are outside the usual range. Worth mentioning at your next visit; food alone can't explain or fix them." />
      <ResultsBlock id={OTHER_RESULTS_ID} title="Other results to mention to your doctor" groups={r.other} onEdit={onEdit} defaultOpen highlight={highlight === OTHER_RESULTS_ID}
        note="These have no food link, so no food advice is given. Also worth a mention at your next visit." />
    </div>
  );
}

/** Saved reports, your sex setting, and deleting everything. */
export function ReportsTab({ reports, person, onEditReport, onDeleteReport, onSex, onDeleteAll }) {
  return (
    <div className="space-y-3">
      <section className={`${card} space-y-2`}>
        <h2 className="font-semibold">Saved reports</h2>
        <ul className="space-y-1.5">
          {reports.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{fmtDate(r.date)}</span>
                <span className="block text-xs text-gray-500 dark:text-gray-400">{r.markers.length} results{r.lab ? ` · ${r.lab}` : ""}</span>
              </span>
              <button type="button" aria-label={`Edit report from ${r.date}`} onClick={() => onEditReport(r)} className="grid h-11 w-11 place-items-center rounded-full active:bg-gray-100 dark:active:bg-gray-800"><PencilLine size={16} /></button>
              <button type="button" aria-label={`Delete report from ${r.date}`} onClick={() => onDeleteReport(r)} className="grid h-11 w-11 place-items-center rounded-full text-rose-600 active:bg-gray-100 dark:active:bg-gray-800"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      </section>
      <section className={`${card} space-y-2`}>
        <h2 className="font-semibold">Your data</h2>
        <label className="flex items-center justify-between gap-2 text-sm">Sex (sets reference food targets)
          <select value={person?.sex || ""} onChange={(e) => onSex(e.target.value || null)} className="min-h-10 rounded-xl border border-gray-200 bg-white px-2 dark:border-gray-700 dark:bg-gray-900"><option value="">Not set</option><option value="male">Male</option><option value="female">Female</option></select>
        </label>
        <button type="button" onClick={onDeleteAll} className="min-h-11 w-full rounded-2xl border border-rose-300 text-sm font-semibold text-rose-700 dark:border-rose-800 dark:text-rose-300">Delete all my health data</button>
      </section>
    </div>
  );
}
