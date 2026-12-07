import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ArrowDown, ArrowUp, Minus, X } from "lucide-react";
import Layout from "../components/Layout";
import AreaBadge from "../components/AreaBadge";
import GuestBanner from "../components/GuestBanner";
import Sparkline from "../components/Sparkline";
import Disclaimer from "../components/health/Disclaimer";
import { useHealth } from "../hooks/useHealth";
import { useHealthGoals } from "../hooks/useHealthGoals";
import { goalRows, progressText } from "../utils/health/healthGoals";
import { HEALTH_PATH } from "../utils/health/routes";
import { toast } from "../hooks/use-toast";

const TREND = { better: [ArrowDown, "Getting better", "text-emerald-700 dark:text-emerald-400"], worse: [ArrowUp, "Moving the other way", "text-amber-700 dark:text-amber-300"], same: [Minus, "No change yet", "text-gray-500 dark:text-gray-400"] };

function GoalCard({ row, onEdit, onReset, onRemove }) {
  const { marker, progress: p } = row;
  const [val, setVal] = useState(row.goal ?? "");
  const [Icon, trendText, tone] = p ? TREND[p.trend] : [Minus, "", ""];
  return (
    <li className="space-y-2 rounded-2xl bg-white p-3 dark:bg-gray-900/60">
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{marker.name}</span>
          {p ? <span className="block text-sm text-gray-700 tabular-nums dark:text-gray-200">{progressText(marker.name, p, marker.unit)}</span> : <span className="block text-sm text-gray-600 dark:text-gray-300">Pick a goal to see how far along it is.</span>}
        </span>
        <button type="button" aria-label={`Stop tracking ${marker.name}`} onClick={onRemove} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-gray-500"><X size={16} /></button>
      </div>
      {row.series.length > 0 && (
        <div className="flex items-center gap-3">
          <Sparkline values={row.series.map((s) => s.value)} goal={row.goal || 0} verdict={p?.trend === "better" ? "good" : p?.trend === "worse" ? "low" : "none"} width={120} height={36} />
          {p && <span className={`flex items-center gap-1 text-xs font-medium ${tone}`}><Icon size={13} aria-hidden /> {trendText}</span>}
        </div>
      )}
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); const n = parseFloat(val); if (Number.isFinite(n)) onEdit(n); }}>
        <label className="flex flex-1 items-center gap-2 text-xs text-gray-600 dark:text-gray-300">Goal ({marker.unit})
          <input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} aria-label={`${marker.name} goal`} className="min-h-10 w-24 rounded-xl border border-gray-200 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900" />
        </label>
        <button type="submit" className="min-h-10 rounded-full bg-gray-100 px-3 text-xs font-semibold dark:bg-gray-800">Set</button>
        {row.edited && <button type="button" onClick={() => { setVal(row.defaultGoal ?? ""); onReset(); }} className="min-h-10 px-2 text-xs font-medium text-blue-600 dark:text-blue-400">Use the range edge</button>}
      </form>
    </li>
  );
}

/** The Goal page of Health: goals per lab marker ("reduce how much"), from the reports only. Out-of-range markers are tracked by default. */
export default function HealthGoals() {
  const health = useHealth();
  const enabled = health.loaded && health.signedIn && health.consented && health.reports.length > 0;
  const goals = useHealthGoals(enabled);
  const rows = enabled && goals.loaded ? goalRows(health.reports, health.markers, goals.saved) : [];
  const trackedKeys = new Set(rows.map((r) => r.key));
  const addable = health.markers.filter((m) => !trackedKeys.has(m.key));
  const guard = (fn) => fn().catch(() => toast({ title: "Couldn't save that", description: "Please try again.", variant: "destructive" }));
  return (
    <Layout>
      <div className="space-y-3 pb-24">
        <div>
          <Link to={HEALTH_PATH} className="mb-1 flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Health</Link>
          <div className="flex items-center gap-2"><AreaBadge area="health" /><h1 className="text-2xl font-bold">Health goals</h1></div>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Pick results you would like to move. Your reports are the only data, so progress shows when a new report is added.</p>
        </div>
        {!health.loaded ? <p className="text-sm text-gray-500">Loading…</p>
          : !health.signedIn ? <GuestBanner />
          : !enabled ? <p className="rounded-3xl bg-gray-50 p-4 text-sm dark:bg-gray-800/70">Add a report in <Link to={HEALTH_PATH} className="font-semibold text-blue-600 underline dark:text-blue-400">Health</Link> to set goals.</p>
          : (
            <>
              {rows.length === 0 && <p className="rounded-3xl bg-gray-50 p-4 text-sm dark:bg-gray-800/70">Everything is in range, so there is nothing to bring down or up right now. You can still pick a result below.</p>}
              <ul className="space-y-2">
                {rows.map((r) => (
                  <GoalCard key={r.key + r.goal} row={r}
                    onEdit={(n) => guard(() => goals.update((s) => ({ ...s, goals: { ...s.goals, [r.key]: n }, removed: s.removed.filter((k) => k !== r.key) })))}
                    onReset={() => guard(() => goals.update((s) => { const g = { ...s.goals }; delete g[r.key]; return { ...s, goals: g }; }))}
                    onRemove={() => guard(() => goals.update((s) => ({ ...s, removed: [...new Set([...s.removed, r.key])], tracked: s.tracked.filter((k) => k !== r.key) })))} />
                ))}
              </ul>
              {addable.length > 0 && (
                <label className="flex items-center gap-2 text-sm">Track another result
                  <select value="" onChange={(e) => e.target.value && guard(() => goals.update((s) => ({ ...s, tracked: [...new Set([...s.tracked, e.target.value])], removed: s.removed.filter((k) => k !== e.target.value) })))} className="min-h-10 flex-1 rounded-xl border border-gray-200 bg-white px-2 dark:border-gray-700 dark:bg-gray-900">
                    <option value="">Choose…</option>{addable.map((m) => <option key={m.key + m.name} value={m.key}>{m.name}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
        <Disclaimer />
      </div>
    </Layout>
  );
}
