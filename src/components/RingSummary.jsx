/**
 * The ring + bars summary on top of a page, laid out like Nutrition's day summary: the ring on the left, "7 / 83" rows with thin bars on the right.
 *   big / small: the two lines inside the ring ("1.5 L" / "to go")   pct: 0 to 100   done: ring turns green   stroke: ring colour
 *   value / of: the bold headline ("750 ml" / "2.3 L")   bar: bar colour class
 *   rows: [{ label, value, pct }]  (pct 0 to 100 fills that row's bar)
 */
export default function RingSummary({ label, big, small, pct, done = false, stroke = "#3b82f6", value, of, bar = "bg-blue-500", rows = [] }) {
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
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm"><b>{value}</b> <span className="text-gray-500 dark:text-gray-400">/ {of}</span></p>
        {rows.map((r2) => (
          <div key={r2.label}>
            <div className="flex justify-between text-xs"><span>{r2.label}</span><span className="text-gray-500 dark:text-gray-400">{r2.value}</span></div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              <div className={`h-full rounded-full ${bar} transition-all`} style={{ width: `${Math.min(100, Math.max(0, r2.pct))}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
