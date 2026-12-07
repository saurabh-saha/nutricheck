const ZONE = { ok: "bg-emerald-300 dark:bg-emerald-700", mild: "bg-amber-300 dark:bg-amber-600", far: "bg-rose-300 dark:bg-rose-700" };
const DOT = { ok: "bg-emerald-700 dark:bg-emerald-300", mild: "bg-amber-700 dark:bg-amber-300", far: "bg-rose-700 dark:bg-rose-300" };
const WORD = { ok: "in the usual range", mild: "a little out of range", far: "well out of range" };

/**
 * The range scale used on Results and Goals: colour zones (green usual, amber a little out, red far out), a pin at the current value with its
 * label, a tick at the goal, and with an earlier report a faint dot and a dashed line from then to now. Colour is never the only cue: the
 * whole scale has a text label and the row keeps its Low / High chip.
 */
export default function RangeScale({ scale, name, valueLabel, goalLabel, showValue = true }) {
  if (!scale) return null;
  const { zones, now, beyond, tone, goal, baseline } = scale;
  const from = baseline != null ? Math.min(baseline, now) : null;
  const label = `${name}: ${valueLabel || ""} ${WORD[tone]}${beyond ? ", beyond the end of the scale" : ""}${goalLabel ? `, goal ${goalLabel}` : ""}`.replace(/\s+/g, " ").trim();
  return (
    <div className={`relative mx-3 ${showValue ? "mt-4" : "mt-1"} h-2.5`} role="img" aria-label={label}>
      <div className="absolute inset-0 overflow-hidden rounded-full">
        {zones.map((z) => <div key={z.from + z.tone} className={`absolute inset-y-0 ${ZONE[z.tone]}`} style={{ left: `${z.from}%`, width: `${z.to - z.from}%` }} />)}
      </div>
      {baseline != null && (
        <>
          <div className="absolute top-1/2 border-t-2 border-dashed border-gray-500/70 dark:border-gray-300/70" style={{ left: `${from}%`, width: `${Math.abs(now - baseline)}%` }} />
          <div className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gray-500/50 dark:bg-gray-300/50" style={{ left: `${baseline}%` }} />
        </>
      )}
      {goal != null && <div className="absolute -top-1 w-0.5 -translate-x-1/2 rounded bg-gray-900 dark:bg-white" style={{ left: `${goal}%`, height: "1.125rem" }} />}
      <div className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-gray-900 ${DOT[tone]}`} style={{ left: `${now}%` }} />
      {showValue && valueLabel && <span className="absolute -top-4 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold tabular-nums text-gray-800 dark:text-gray-100" style={{ left: `${Math.min(88, Math.max(12, now))}%` }}>{valueLabel}{beyond && <span aria-hidden> {beyond === "high" ? "▸" : "◂"}</span>}</span>}
    </div>
  );
}
