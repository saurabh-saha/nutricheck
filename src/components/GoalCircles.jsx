import { Link } from "react-router-dom";
import { Check } from "lucide-react";

// ONE colour for every circle on every goal (F-739, CTO: "the tick should be blue; all circles same colour"): the fill and the solid done circle.
// A one-line change. The only other colour is red for an exceeded limit (a warning).
export const CIRCLE_BLUE = "bg-blue-600";
// A tick drawn over a partial fill (limit goals): dark with a light glow in light theme, white with a dark glow in dark theme, legible on the fill and the empty part.
const TICK_OVER_FILL = "text-gray-900 drop-shadow-[0_0_1.5px_rgba(255,255,255,0.95)] dark:text-white dark:drop-shadow-[0_0_1.5px_rgba(0,0,0,0.9)]";

/** One circle (F-735): empty outline, filled from the bottom by the day's fraction, solid blue with a white tick when done, red with "!" when a limit is broken. */
function Circle({ c }) {
  const pct = Math.round((c.frac || 0) * 100);
  const solid = c.mode === "done" ? CIRCLE_BLUE : c.mode === "over" ? "bg-rose-600" : "";
  const today = c.today || c.current;
  return (
    <span className={`relative grid h-7 w-7 shrink-0 place-items-center rounded-full ${today ? "ring-2 ring-blue-300 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-gray-900" : ""}`} data-mode={c.mode} data-testid="goal-circle-face">
      <span className={`absolute inset-0 overflow-hidden rounded-full ring-1 ring-inset ${c.mode === "empty" || c.mode === "rest" ? "ring-gray-300 dark:ring-gray-600" : "ring-gray-300/60 dark:ring-gray-600/60"} ${solid}`}>
        {(c.mode === "fill" || c.mode === "under") && <span className={`absolute inset-x-0 bottom-0 ${CIRCLE_BLUE} transition-[height] duration-500 motion-reduce:transition-none`} style={{ height: `${pct}%` }} data-testid="circle-fill" />}
      </span>
      {c.mode === "done" && <Check size={15} strokeWidth={3.5} className="relative text-white" aria-hidden />}
      {c.mode === "under" && <Check size={15} strokeWidth={3.5} className={`relative ${TICK_OVER_FILL}`} aria-hidden data-testid="under-tick" />}
      {c.mode === "over" && <span className="relative text-[13px] font-extrabold leading-none text-white" aria-hidden>!</span>}
      {c.mode === "rest" && <span className="relative h-1 w-1 rounded-full bg-gray-400" aria-hidden />}
    </span>
  );
}

/**
 * Row 3 of every goal card: seven equal columns (at least 36 px each), the circle, then its letter (M T W T F S S, today bold) or, for weight,
 * W1..W7 with the week's first day underneath. Each column is a 44 px link that opens that day (or week) when it knows where.
 */
export default function GoalCircles({ circles, name }) {
  const weeks = circles.type === "weeks";
  return (
    <ul className="flex items-start justify-between" aria-label={weeks ? `${name}: last seven weeks` : `${name}: last seven days`} data-testid="goal-circles">
      {circles.items.map((c) => {
        const body = (
          <>
            <Circle c={c} />
            <span className={`text-[10px] leading-none ${c.today || c.current ? "font-bold text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>{c.letter}</span>
            {c.sub && <span className="text-center text-[9px] leading-tight text-gray-500 dark:text-gray-400">{c.sub}</span>}
          </>
        );
        return (
          <li key={c.key} className="flex min-w-9 flex-1 justify-center">
            {c.href ? (
              <Link to={c.href} aria-label={c.label} data-testid="goal-day" className="relative z-10 flex min-h-11 min-w-11 flex-col items-center justify-start gap-1 rounded-xl py-1.5 hover:bg-gray-100 active:scale-90 active:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-gray-800 dark:active:bg-gray-700">{body}</Link>
            ) : (
              <span role="img" aria-label={c.label} className="flex min-h-11 min-w-9 flex-col items-center justify-start gap-1 py-1.5">{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
