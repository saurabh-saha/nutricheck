import { dayMonth } from "../utils/weightLog";
import { outOf10Text, scoreOutOf10 } from "../utils/goalTracker";

const W = 300, H = 110, PAD = { l: 8, r: 54, t: 12, b: 12 };
const t = (d) => new Date(`${d}T12:00:00`).getTime();

/** The goal score over the last days as a small line (F-740): y is the score as a share of that day's total, dots on each day, the latest value labelled. Inline SVG. */
export default function GoalScoreChart({ series }) {
  if (!series.length) return null;
  const t0 = t(series[0].date), t1 = t(series.at(-1).date);
  const x = (d) => (series.length === 1 || t1 === t0 ? (W - PAD.r) / 2 : PAD.l + ((t(d) - t0) / (t1 - t0)) * (W - PAD.r - PAD.l));
  const y = (f) => PAD.t + (1 - f) * (H - PAD.t - PAD.b);
  const last = series.at(-1);
  const ten = (s) => outOf10Text(s.score, s.total);
  const tens = series.map((s) => scoreOutOf10(s.score, s.total));
  const summary = series.length === 1
    ? `Goal score ${ten(last)} out of 10 on ${dayMonth(last.date)}.`
    : `Goal score over ${series.length} days, from ${ten(series[0])} on ${dayMonth(series[0].date)} to ${ten(last)} on ${dayMonth(last.date)}, out of 10. Highest ${Math.max(...tens)}, lowest ${Math.min(...tens)}.`;
  return (
    <figure className="rounded-lg border border-gray-200 p-3 dark:border-gray-700" data-testid="goal-score-chart">
      <figcaption className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Goal score, last 30 days</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" role="img" aria-label={summary}>
        <text x={W - PAD.r + 7} y={y(0) + 4} className="fill-gray-500 text-[9px] dark:fill-gray-400">0</text>
        <text x={W - PAD.r + 7} y={y(1) + 4} className="fill-gray-500 text-[9px] dark:fill-gray-400">10</text>
        <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} className="stroke-gray-200 dark:stroke-gray-700" strokeWidth="1" />
        <line x1={PAD.l} x2={W - PAD.r} y1={y(1)} y2={y(1)} className="stroke-gray-200 dark:stroke-gray-700" strokeWidth="1" strokeDasharray="3 3" />
        {series.length > 1 && <polyline points={series.map((s) => `${x(s.date).toFixed(1)},${y(s.frac).toFixed(1)}`).join(" ")} fill="none" className="stroke-blue-600 dark:stroke-blue-400" strokeWidth="2" strokeLinejoin="round" />}
        {series.map((s) => <circle key={s.date} cx={x(s.date)} cy={y(s.frac)} r="3" className="fill-blue-600 dark:fill-blue-400" data-testid="score-dot"><title>{`${dayMonth(s.date)}: ${ten(s)}/10`}</title></circle>)}
        <text x={x(last.date) + 7} y={y(last.frac) + 4} className="fill-gray-900 text-[11px] font-bold dark:fill-white">{ten(last)}/10</text>
      </svg>
      <p className="sr-only">{summary}</p>
      {series.length === 1 && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400" data-testid="chart-build-up">Your score will build up day by day.</p>}
    </figure>
  );
}
