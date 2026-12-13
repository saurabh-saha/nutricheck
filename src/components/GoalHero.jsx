import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, History, Info } from "lucide-react";
import GoalScoreSheet from "./GoalScoreSheet";
import WeekCompare from "./WeekCompare";
import { useLastWeek } from "../hooks/useLastWeek";
import { weekDelta } from "../utils/goalScoreLog";
import { historyPath } from "../routes";
import { heroLabel, heroLines, outOf10Text, scoreOutOf10 } from "../utils/goalTracker";

const R = 40;
const C = 2 * Math.PI * R;

/**
 * The summary card at the top of the Goals page (F-734): a ring made of the states (green on track, amber almost, red slipping, grey the rest) with
 * "5/9" in the middle, one friendly sentence and the legend. The ring draws itself in once (not with reduced motion). With `to` (the Home widget, F-738) the whole card is ONE
 * link to that page: a single focusable element whose aria-label has the counts, with a chevron at the right edge; without it (the Goals page) it is a plain section.
 */
export default function GoalHero({ summary, to = "", goals = [], variant = to ? "home" : "goals" }) {
  const [ready, setReady] = useState(false);
  const [why, setWhy] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(id); }, []);
  const c = summary.counts || {};
  const good = (c.onTrack || 0) + (c.done || 0);
  const rest = Math.max(0, summary.total - good - (c.almost || 0) - (c.slipping || 0));
  const segments = [[good, "stroke-emerald-500"], [c.almost || 0, "stroke-amber-500"], [c.slipping || 0, "stroke-rose-500"], [rest, "stroke-gray-300 dark:stroke-gray-600"]].filter(([n]) => n > 0);
  let start = 0;
  const lines = heroLines(summary);
  const last = useLastWeek();
  const now = (summary.scored ?? summary.total) > 0 ? scoreOutOf10(summary.score ?? good, summary.scored ?? summary.total) : null;
  const wk = last?.enough && now !== null ? weekDelta(now, last.out10) : null;
  const label = heroLabel(summary, variant) + (wk ? `. Last week ${last.out10} out of 10, ${wk.dir === "same" ? "no change" : `${wk.dir === "up" ? "up" : "down"} ${wk.text.slice(1)}`}` : "");
  const Root = to ? "div" : "section";
  const base = "block rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70";
  const rootProps = to
    ? { "data-testid": "goal-hero", className: `${base} relative min-h-11 transition active:scale-[0.99] active:bg-gray-100 hover:bg-gray-100 motion-reduce:transition-none motion-reduce:active:scale-100 dark:active:bg-gray-800 dark:hover:bg-gray-800` }
    : { "aria-label": "Goal summary", "data-testid": "goal-hero", className: base };
  return (
    <>
    <Root {...rootProps}>
      {to && <Link to={to} aria-label={`${label}. Open goals`} data-testid="goal-hero-link" className="absolute inset-0 rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" />}
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 min-[360px]:flex-nowrap ${to ? "pointer-events-none" : ""}`}>
        <div className="relative h-24 w-24 shrink-0" {...(to ? { "aria-hidden": true } : { role: "img", "aria-label": label })} data-testid="goal-ring">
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
          {/* The centre sits inside the ring's inner circle (about 67 of the 96 px): clipped to it, so no text can ever spill over the ring (F-756). */}
          <div className="absolute left-1/2 top-1/2 grid h-[66px] w-[66px] -translate-x-1/2 -translate-y-1/2 place-content-center overflow-hidden text-center" aria-hidden data-testid="ring-centre">
            {(summary.scored ?? summary.total) > 0 ? (
              <>
                <span className="flex items-baseline justify-center gap-px leading-none">
                  <span className="text-xl font-extrabold tabular-nums" data-testid="hero-number">{outOf10Text(summary.score ?? good, summary.scored ?? summary.total)}</span>
                  <span className="text-xs font-bold text-gray-500 dark:text-gray-400" data-testid="hero-of-ten">/10</span>
                </span>
                <span className="mt-0.5 text-[9px] font-medium text-gray-500 dark:text-gray-400" data-testid="hero-caption">goal score</span>
              </>
            ) : (
              <span className="text-[13px] font-semibold leading-tight text-gray-500 dark:text-gray-400" data-testid="hero-no-score">No score<br />yet</span>
            )}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            {to ? <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">This week</p> : <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">This week</h2>}
            {!to && (
              <span className="-mr-2 flex shrink-0 items-center">
                <button type="button" onClick={() => setWhy(true)} aria-label="How this score is worked out" title="How this score is worked out" data-testid="score-info" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-blue-600 active:scale-90 motion-reduce:active:scale-100 dark:text-blue-300"><Info size={20} aria-hidden /></button>
                <Link to={historyPath("goals")} aria-label="Goal score history" title="Goal score history" data-testid="score-history-link" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-blue-600 active:scale-90 dark:text-blue-400"><History size={18} aria-hidden /></Link>
              </span>
            )}
          </div>
          <div className="text-[15px] font-bold leading-snug" data-testid="hero-sentence">
            {lines.prefix && <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">{lines.prefix}</p>}
            {lines.lines.map((l) => <p key={l}>{l}</p>)}
            {lines.more > 0 && <p className="text-xs font-medium text-gray-500 dark:text-gray-400" data-testid="hero-more">+{lines.more} more</p>}
          </div>
          {variant === "goals" && (
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-600 dark:text-gray-300" aria-hidden data-testid="hero-legend">
              {[[good, "on track", "bg-emerald-500"], [c.almost || 0, "almost", "bg-amber-500"], [c.slipping || 0, "slipping", "bg-rose-500"], [c.notStarted || 0, "not started", "bg-gray-400"]].filter(([n]) => n > 0).map(([n, t, dot]) => (
                <span key={t} className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${dot}`} />{n} {t}</span>
              ))}
            </p>
          )}
          {now !== null && <WeekCompare now={now} last={last} className="mt-1.5" />}
        </div>
        {to && <ChevronRight size={20} aria-hidden className="shrink-0 text-gray-400" data-testid="hero-chevron" />}
      </div>
    </Root>
      {why && <GoalScoreSheet goals={goals} last={last} onClose={() => setWhy(false)} />}
    </>
  );
}
