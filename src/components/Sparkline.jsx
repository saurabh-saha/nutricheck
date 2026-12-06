const TONE = { good: "text-emerald-500", ok: "text-sky-500", low: "text-amber-500", none: "text-gray-400 dark:text-gray-500" };

/**
 * A tiny trend line (like a share-price ticker): the last days as a line with a soft fill, a dashed goal line and a dot on today.
 *   values: numbers oldest first   goal: optional dashed line   verdict: colour (good / ok / low / none)
 * Decorative: the row it sits in carries the accessible text.
 */
export default function Sparkline({ values, goal = 0, verdict = "none", width = 84, height = 32 }) {
  const pad = 3;
  const top = Math.max(goal * 1.15, ...values, 1);
  const x = (i) => pad + (values.length > 1 ? (i * (width - pad * 2)) / (values.length - 1) : 0);
  const y = (v) => height - pad - (v / top) * (height - pad * 2);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const last = values.length - 1;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`shrink-0 ${TONE[verdict] || TONE.none}`} aria-hidden="true" focusable="false">
      {goal > 0 && <line x1={pad} x2={width - pad} y1={y(goal)} y2={y(goal)} stroke="currentColor" strokeOpacity=".35" strokeDasharray="3 3" />}
      <polygon points={`${x(0)},${height - pad} ${pts.join(" ")} ${x(last)},${height - pad}`} fill="currentColor" fillOpacity=".12" />
      <polyline points={pts.join(" ")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(values[last])} r="2.8" fill="currentColor" />
    </svg>
  );
}
