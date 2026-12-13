const H = 140; // bar area height in px, same as the food week chart

/**
 * The last days as bars with a dashed goal line: the chart on top of the Water and Meditate pages (same look as Track's week chart).
 *   series: [{ date, value }] oldest first   goal: number   format(v): "1.5 L"   tone: bar colour class   metTone: colour once the goal is met
 *   selectedDate / onSelectDate: tap a bar to pick that day
 */
export default function DayBars({ title = "This week", series, goal, format, tone = "bg-blue-500", metTone = "bg-emerald-500", selectedDate, onSelectDate }) {
  const logged = series.filter((d) => d.value > 0);
  const avg = logged.length ? Math.round(logged.reduce((t, d) => t + d.value, 0) / logged.length) : 0;
  const top = Math.max(goal * 1.25, ...series.map((d) => d.value), 1);
  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label={title}>
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        <span className="text-xs text-gray-500 dark:text-gray-400">avg {format(avg)} · goal {format(goal)}</span>
      </div>
      <div className="relative mt-4" style={{ height: H + 22 }}>
        {goal > 0 && (
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-gray-400 dark:border-gray-500" style={{ top: H - (goal / top) * H }} aria-hidden>
            <span className="absolute -top-4 right-0 text-[10px] text-gray-500 dark:text-gray-400">goal</span>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-end justify-between gap-2" style={{ height: H }}>
          {series.map((d) => {
            const sel = d.date === selectedDate;
            return (
              <button key={d.date} type="button" onClick={() => onSelectDate?.(d.date)} aria-label={`${d.date}: ${format(d.value)}`} className="flex h-full flex-1 flex-col justify-end">
                <span className={`block w-full rounded-t-lg transition-all ${goal > 0 && d.value >= goal ? metTone : tone} ${sel ? "opacity-100" : "opacity-40"}`}
                  style={{ height: d.value ? Math.max(4, (d.value / top) * H) : 2 }} />
              </button>
            );
          })}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-between gap-2">
          {series.map((d) => (
            <span key={d.date} className={`flex-1 text-center text-[11px] ${d.date === selectedDate ? "font-semibold text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
              {new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "narrow" })}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
