import { useMemo, useState } from "react";
import { chartSummary, dayMonth as dm } from "../utils/weightLog";

const W = 300, H = 120, PAD = { l: 8, r: 8, t: 14, b: 16 };
const WEEKS = 12;
const t = (d) => new Date(`${d}T12:00:00`).getTime();

/**
 * Weight check-ins over time (F-726): dots on each check-in joined by a line, a dashed line at the goal, the start weight marked, the latest value
 * labelled, the scale padded so two points read well. Last 12 weeks, or all. chart: { points: [{date, kg}], goal, start }. Inline SVG, no library.
 */
export default function WeightChart({ chart }) {
  const [all, setAll] = useState(false);
  const [tip, setTip] = useState(null);
  const view = useMemo(() => {
    const pts = chart.points;
    if (all || !pts.length) return pts;
    const from = t(pts.at(-1).date) - WEEKS * 7 * 86400000;
    return pts.filter((p) => t(p.date) >= from);
  }, [chart.points, all]);
  if (!view.length) return null;
  const vals = [...view.map((p) => p.kg), chart.goal, ...(chart.start ? [chart.start] : [])];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max((hi - lo) * 0.2, 1);
  lo -= pad; hi += pad;
  const t0 = t(view[0].date), t1 = t(view.at(-1).date);
  const x = (d) => (view.length === 1 || t1 === t0 ? W / 2 : PAD.l + ((t(d) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r - 28)); // room at the right for the latest label
  const y = (kg) => PAD.t + (1 - (kg - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const last = view.at(-1);
  const line = view.map((p) => `${x(p.date).toFixed(1)},${y(p.kg).toFixed(1)}`).join(" ");
  const label = chartSummary(chart.points, chart.goal);
  return (
    <div className="mt-2" data-testid="weight-chart">
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full text-gray-400 dark:text-gray-500">
          <line x1={PAD.l} x2={W - PAD.r} y1={y(chart.goal)} y2={y(chart.goal)} stroke="currentColor" strokeDasharray="4 3" strokeWidth="1" data-testid="goal-line" />
          <text x={W - PAD.r} y={y(chart.goal) - 3} textAnchor="end" className="fill-current text-[9px]">Goal {chart.goal} kg</text>
          {chart.start && <text x={PAD.l} y={y(chart.start) - 4} className="fill-current text-[9px]" data-testid="start-mark">Start {chart.start} kg</text>}
          {view.length > 1 && <polyline points={line} fill="none" className="stroke-blue-500" strokeWidth="2" strokeLinejoin="round" />}
          {view.map((p) => (
            <circle key={p.date} cx={x(p.date)} cy={y(p.kg)} r="4.5" tabIndex={0} role="img" aria-label={`${p.kg} kg on ${dm(p.date)}`} data-testid="weight-point"
              className="fill-blue-600 stroke-white outline-none focus-visible:stroke-blue-300 dark:stroke-gray-900" strokeWidth="2"
              onFocus={() => setTip(p)} onBlur={() => setTip(null)} onMouseEnter={() => setTip(p)} onMouseLeave={() => setTip(null)}><title>{`${p.kg} kg on ${dm(p.date)}`}</title></circle>
          ))}
          <text x={Math.min(x(last.date) + 7, W - PAD.r)} y={y(last.kg) + 3} textAnchor={x(last.date) + 7 > W - 30 ? "end" : "start"} className="fill-gray-900 text-[10px] font-semibold dark:fill-white" dy={x(last.date) + 7 > W - 30 ? -9 : 0}>{last.kg} kg</text>
        </svg>
        {tip && <p className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded bg-gray-900 px-2 py-0.5 text-[11px] text-white" role="status">{tip.kg} kg on {dm(tip.date)}</p>}
      </div>
      <div className="flex items-center justify-between gap-2">
        {chart.points.length === 1 ? <p className="text-[11px] text-gray-500 dark:text-gray-400">Add your next check-in next week</p> : <span />}
        {chart.points.length > 1 && (
          <button type="button" onClick={() => setAll((a) => !a)} aria-pressed={all} className="relative z-10 inline-flex min-h-11 items-center rounded-full px-3 text-xs font-semibold text-blue-600 dark:text-blue-400">
            {all ? "Last 12 weeks" : "All"}
          </button>
        )}
      </div>
    </div>
  );
}
