/**
 * The ring + lines summary on top of a page, laid out like Track's day summary (ring left, numbers right).
 *   big / small: the two lines inside the ring ("1.5 L" / "left")   pct: 0 to 100   done: ring turns green
 *   headline: bold line on the right ("750 ml / 2.5 L")   lines: [{ label, value }]   stroke: ring colour while not done
 */
export default function RingSummary({ label, big, small, pct, done = false, stroke = "#3b82f6", headline, lines = [] }) {
  const size = 104, w = 10, r = (size - w) / 2, c = 2 * Math.PI * r;
  return (
    <section className="flex items-center gap-4 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label={`${big} ${small}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={w} stroke="currentColor" className="text-gray-200 dark:text-gray-700" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={w} strokeLinecap="round" stroke={done ? "#10b981" : stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s ease" }} />
        <text x="50%" y="47%" textAnchor="middle" className="fill-current text-xl font-bold">{big}</text>
        <text x="50%" y="64%" textAnchor="middle" className="fill-gray-500 text-[10px]">{small}</text>
      </svg>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-sm font-semibold">{headline}</p>
        {lines.map((l) => (
          <p key={l.label} className="flex justify-between gap-2 text-xs"><span>{l.label}</span><span className="text-gray-500 dark:text-gray-400">{l.value}</span></p>
        ))}
      </div>
    </section>
  );
}
