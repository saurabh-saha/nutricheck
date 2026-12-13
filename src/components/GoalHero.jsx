import { useEffect, useState } from "react";
import { heroLabel, heroSentence } from "../utils/goalTracker";

const R = 40;
const C = 2 * Math.PI * R;

/**
 * The summary card at the top of the Goals page (F-734): a ring made of the states (green on track, amber almost, red slipping, grey the rest) with
 * "5/9" in the middle, one friendly sentence,. The ring draws itself in once (not with reduced motion).
 */
export default function GoalHero({ summary }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(id); }, []);
  const c = summary.counts || {};
  const good = (c.onTrack || 0) + (c.done || 0);
  const rest = Math.max(0, summary.total - good - (c.almost || 0) - (c.slipping || 0));
  const segments = [[good, "stroke-emerald-500"], [c.almost || 0, "stroke-amber-500"], [c.slipping || 0, "stroke-rose-500"], [rest, "stroke-gray-300 dark:stroke-gray-600"]].filter(([n]) => n > 0);
  let start = 0;
  const label = heroLabel(summary);
  return (
    <section aria-label="Goal summary" data-testid="goal-hero" className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-center gap-4">
        <div className="relative h-24 w-24 shrink-0" role="img" aria-label={label} data-testid="goal-ring">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r={R} fill="none" strokeWidth="10" className="stroke-gray-200 dark:stroke-gray-700" />
            {segments.map(([n, cls], i) => {
              const len = (n / summary.total) * C;
              const el = (
                <circle key={i} cx="50" cy="50" r={R} fill="none" strokeWidth="10" strokeLinecap="butt" className={`${cls} transition-[stroke-dasharray] duration-700 ease-out motion-reduce:transition-none`}
                  strokeDasharray={ready ? `${Math.max(0, len - 1.5)} ${C}` : `0 ${C}`} strokeDashoffset={-start} data-testid="ring-segment" />
              );
              start += len;
              return el;
            })}
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center" aria-hidden>
            <span className="text-2xl font-extrabold leading-none tabular-nums" data-testid="hero-number">{good}/{summary.total}</span>
            <span className="mt-0.5 text-[10px] font-medium text-gray-500 dark:text-gray-400">on track</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">This week</h2>
          </div>
          <p className="text-lg font-bold leading-snug" data-testid="hero-sentence">{heroSentence(summary)}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-600 dark:text-gray-300" aria-hidden>
            {[[good, "on track", "bg-emerald-500"], [c.almost || 0, "almost", "bg-amber-500"], [c.slipping || 0, "slipping", "bg-rose-500"]].filter(([n]) => n > 0).map(([n, t, dot]) => (
              <span key={t} className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${dot}`} />{n} {t}</span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
