import { COPY } from "../utils/health/copy";
import RangeScale from "../components/health/RangeScale";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronDown, Minus, Plus, Search, Stethoscope } from "lucide-react";
import Layout from "../components/Layout";
import LogRow from "../components/LogRow";
import AreaBadge from "../components/AreaBadge";
import GuestBanner from "../components/GuestBanner";
import Sparkline from "../components/Sparkline";
import Disclaimer from "../components/health/Disclaimer";
import { useHealth } from "../hooks/useHealth";
import { useHealthGoals } from "../hooks/useHealthGoals";
import { goalRows, groupGoals, goalState, goalSummary } from "../utils/health/healthGoals";
import { infoFor } from "../utils/health/markerInfo";
import { ICONS, IMPACT_TONE } from "../utils/health/markerIcons";
import { noticeFor } from "../utils/health/rules";
import { cycleStatus, cleanInterval, INTERVALS } from "../utils/health/reportCycle";
import { getTodayDate } from "../utils/nutritionTracker";
import { HEALTH_PATH } from "../utils/health/routes";
import { toast } from "../hooks/use-toast";

const CHIP = {
  improving: ["Improving", "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"],
  same: ["Same", "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"],
  worse: ["Worse", "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"],
  waiting: ["", ""], // one report: no chip on each card; the page summary says it once
  reached: ["Reached", "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"],
  none: ["", ""],
};
const valueText = (row) => `${round(row.marker.value)} ${row.marker.unit || ""}`.trim();
const goalText = (row) => (row.goal == null ? "" : `goal ${row.progress?.dir === "down" ? "<" : row.progress?.dir === "up" ? ">" : ""} ${round(row.goal)}`.replace(/\s+/g, " "));
const stepFor = (g) => (g >= 100 ? 1 : g >= 10 ? 0.5 : 0.1);
const round = (n) => Math.round(n * 100) / 100;

export function GoalCard({ row, onEdit, onReset, onRemove }) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(String(row.goal ?? ""));
  const info = infoFor(row.key), Icon = ICONS[info.icon] || ICONS.CircleHelp;
  const state = goalState(row), [chipText, chipTone] = CHIP[state];
  const severe = noticeFor(row.marker)?.level === "severe";
  const step = stepFor(row.goal || 1);
  const set = (n) => { setVal(String(round(n))); };
  return (
    <li className="rounded-2xl bg-white dark:bg-gray-900/60">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="block min-h-14 w-full rounded-2xl p-3 text-left">
        <span className="flex items-start gap-2">
          <Icon size={16} className={`mt-0.5 shrink-0 ${IMPACT_TONE[info.impact] || IMPACT_TONE.Other}`} role="img" aria-label={info.impact} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{row.marker.name}</span>
            <span className="block text-xs tabular-nums text-gray-600 dark:text-gray-300">{valueText(row)}{goalText(row) && <span className="text-gray-500 dark:text-gray-400"> · {goalText(row)}</span>}</span>
          </span>
          {chipText && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${chipTone}`}>{chipText}</span>}
          <ChevronDown size={14} className={`mt-1 shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
        </span>
        {row.scale && (
          <span className="mt-1 flex items-center gap-3">
            <span className="block min-w-0 flex-1"><RangeScale scale={row.scale} name={row.marker.name} valueLabel={valueText(row)} goalLabel={goalText(row).replace(/^goal /, "")} /></span>
            {row.series.length >= 2 && <Sparkline values={row.series.map((s) => s.value)} goal={row.goal} verdict={state === "improving" ? "good" : state === "worse" ? "low" : "none"} width={56} height={24} />}
          </span>
        )}
      </button>
      {severe && <p className="mx-3 mb-2 flex gap-1.5 rounded-xl bg-rose-50 p-2 text-xs text-rose-900 dark:bg-rose-900/20 dark:text-rose-100"><Stethoscope size={14} className="mt-0.5 shrink-0" aria-hidden />This result is well outside the usual range. Please talk to your doctor soon.</p>}
      {open && (
        <div className="space-y-2 border-t border-gray-100 p-3 dark:border-gray-800">
          <p className="text-xs text-gray-600 dark:text-gray-300">Change the goal if you and your doctor agree on a different one.</p>
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); const n = parseFloat(val); if (Number.isFinite(n)) onEdit(n); }}>
            <button type="button" aria-label="Lower the goal" onClick={() => set((parseFloat(val) || 0) - step)} className="grid h-10 w-10 place-items-center rounded-full bg-gray-100 dark:bg-gray-800"><Minus size={14} /></button>
            <label className="flex flex-1 items-center gap-1 text-xs text-gray-600 dark:text-gray-300">
              <input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} aria-label={`${row.marker.name} goal`} className="min-h-10 w-24 rounded-xl border border-gray-200 bg-white px-2 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900" /> {row.marker.unit}
            </label>
            <button type="button" aria-label="Raise the goal" onClick={() => set((parseFloat(val) || 0) + step)} className="grid h-10 w-10 place-items-center rounded-full bg-gray-100 dark:bg-gray-800"><Plus size={14} /></button>
            <button type="submit" className="min-h-10 rounded-full bg-rose-500 px-4 text-xs font-semibold text-white">Save</button>
          </form>
          <div className="flex flex-wrap gap-3">
            {row.edited && <button type="button" onClick={() => { setVal(String(row.defaultGoal ?? "")); onReset(); }} className="min-h-10 text-xs font-semibold text-blue-600 dark:text-blue-400">Reset to usual range</button>}
            <button type="button" onClick={onRemove} className="min-h-10 text-xs font-semibold text-gray-600 dark:text-gray-300">Remove this goal</button>
          </div>
        </div>
      )}
    </li>
  );
}

/** The report reminder: how often a new report is due (3, 6 or 12 months). Same saved setting as before; the streak sheet only links here. */
export function ReminderCard({ months, onChange }) {
  return (
    <section id="reminder" className="space-y-1.5 rounded-2xl bg-gray-50 p-3 dark:bg-gray-800/70" aria-label={COPY.cycle.reminderTitle}>
      <h2 className="text-sm font-semibold">{COPY.cycle.reminderTitle}</h2>
      <div className="flex gap-1.5" role="radiogroup" aria-label="Reminder interval">
        {INTERVALS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={months === n} onClick={() => onChange(n)} className={`min-h-10 flex-1 rounded-full px-3 text-sm font-medium ${months === n ? "bg-rose-500 text-white" : "bg-white dark:bg-gray-900"}`}>{n} months</button>
        ))}
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.cycle.cadence}</p>
    </section>
  );
}

/** Add a goal: a collapsed, searchable list of the results that have no goal yet. */
export function AddGoal({ options, onAdd }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  if (!options.length) return null;
  const list = options.filter((m) => m.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section className="rounded-2xl bg-gray-50 dark:bg-gray-800/70">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-12 w-full items-center justify-between px-3 text-left text-sm font-semibold">Add a goal <ChevronDown size={14} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden /></button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          <div className="relative"><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search results" aria-label="Search results" className="min-h-10 w-full rounded-xl border border-gray-200 bg-white pl-8 pr-2 text-sm dark:border-gray-700 dark:bg-gray-900" /></div>
          <ul className="max-h-56 divide-y divide-gray-100 overflow-y-auto rounded-xl bg-white dark:divide-gray-800 dark:bg-gray-900">
            {list.map((m) => <li key={m.key + m.name}><button type="button" onClick={() => { onAdd(m.key); setOpen(false); setQ(""); }} className="flex min-h-11 w-full items-center justify-between px-3 text-left text-sm"><span>{m.name}</span><Plus size={14} className="text-gray-400" aria-hidden /></button></li>)}
            {list.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">Nothing matches.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}

/**
 * Health goals: already set up. Every out-of-range result worth working on has a goal (the nearest edge of its usual range); the page opens
 * filled in and nothing needs pressing. Tap a goal to change it, reset it, or remove it. Reports are the only data.
 */
export default function HealthGoals() {
  const health = useHealth();
  const enabled = health.loaded && health.signedIn && health.consented && health.reports.length > 0;
  const goals = useHealthGoals(enabled);
  const ready = enabled && goals.loaded;
  const rows = ready ? goalRows(health.reports, health.markers, goals.saved) : [];
  const trackedKeys = new Set(rows.map((r) => r.key));
  const addable = health.markers.filter((m) => !trackedKeys.has(m.key));
  const cycle = cycleStatus(health.reports.map((r) => r.date), getTodayDate(), cleanInterval(goals.saved.intervalMonths));
  const due = cycle.due ? `next report due ${new Date(`${cycle.due}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : "";
  const guard = (fn) => fn().catch(() => toast({ title: "Couldn't save that", description: "Please try again.", variant: "destructive" }));
  const update = (fn) => guard(() => goals.update(fn));
  return (
    <Layout>
      <div className="space-y-3 pb-24">
        <div>
          <Link to={HEALTH_PATH} className="mb-1 flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Health</Link>
          <div className="flex items-center gap-2"><AreaBadge area="health" /><h1 className="text-2xl font-bold">Health goals</h1></div>
        </div>
        <LogRow add={{ to: HEALTH_PATH, label: "Add a lab report" }} history="health" />
        {!health.loaded ? <p className="text-sm text-gray-500">Loading…</p>
          : !health.signedIn ? <GuestBanner />
          : !enabled ? <p className="rounded-3xl bg-gray-50 p-4 text-sm dark:bg-gray-800/70">Add a report in <Link to={HEALTH_PATH} className="font-semibold text-blue-600 underline dark:text-blue-400">Health</Link> and your goals appear here by themselves.</p>
          : !ready ? <p className="text-sm text-gray-500">Loading…</p>
          : (
            <>
              <ReminderCard months={cleanInterval(goals.saved.intervalMonths)} onChange={(n) => update((s) => ({ ...s, intervalMonths: n }))} />
              <p className="rounded-2xl bg-gray-50 p-3 text-sm font-medium dark:bg-gray-800/70" role="status">{goalSummary(rows, due)}</p>
              {groupGoals(rows).map((g) => (
                <section key={g.label} className="space-y-1.5">
                  <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{g.label}</h2>
                  <ul className="space-y-1.5">
                    {g.rows.map((r) => (
                      <GoalCard key={r.key + r.goal} row={r}
                        onEdit={(n) => update((s) => ({ ...s, goals: { ...s.goals, [r.key]: n }, removed: s.removed.filter((k) => k !== r.key) }))}
                        onReset={() => update((s) => { const g2 = { ...s.goals }; delete g2[r.key]; return { ...s, goals: g2 }; })}
                        onRemove={() => update((s) => ({ ...s, removed: [...new Set([...s.removed, r.key])], tracked: s.tracked.filter((k) => k !== r.key) }))} />
                    ))}
                  </ul>
                </section>
              ))}
              <AddGoal options={addable} onAdd={(key) => update((s) => ({ ...s, tracked: [...new Set([...s.tracked, key])], removed: s.removed.filter((k) => k !== key) }))} />
            </>
          )}
        <Disclaimer />
      </div>
    </Layout>
  );
}
