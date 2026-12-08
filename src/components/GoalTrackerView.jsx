import { Link } from "react-router-dom";
import { Check, ChevronRight, Scale, Sparkles } from "lucide-react";
import { Skeleton, SkeletonRegion } from "./ui/skeleton";
import { STATE_LABEL } from "../utils/goalTracker";
import { ROUTES } from "../routes";

// The Home goal tracker: a headline, a one-glance bar (one segment per goal), then one card per goal. Pure view: the data comes from
// buildGoalTracker (src/utils/goalTracker.js). Colour carries the STATE here (green on track, amber slipping, grey not started, blue
// waiting, teal done), not the area: there is no icon tile per goal.
const STATE = {
  onTrack: { dot: "bg-emerald-500", fill: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  done: { dot: "bg-teal-500", fill: "bg-teal-500", chip: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" },
  slipping: { dot: "bg-amber-500", fill: "bg-amber-500", chip: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  notStarted: { dot: "bg-gray-400 dark:bg-gray-500", fill: "bg-gray-400 dark:bg-gray-500", chip: "bg-gray-100 text-gray-600 dark:bg-gray-700/60 dark:text-gray-300" },
  waiting: { dot: "bg-indigo-400", fill: "bg-indigo-400", chip: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" },
};
const card = "rounded-2xl bg-white dark:bg-gray-900/60";
const LETTER = ["S", "M", "T", "W", "T", "F", "S"];
const dayLetter = (date) => LETTER[new Date(`${date}T12:00:00`).getDay()];

/** Seven days as dots: filled = met, ringed = missed, dashed = no data, today outlined. */
function Dots({ days, state }) {
  const word = { met: "met", missed: "missed", pending: "today, not finished", unknown: "no data" };
  return (
    <ul className="flex items-start justify-between gap-1" aria-label="Last seven days">
      {days.map((d) => (
        <li key={d.date} className="flex flex-1 flex-col items-center gap-1" aria-label={`${d.date}: ${word[d.status]}`}>
          <span className={`grid h-[22px] w-[22px] place-items-center rounded-full text-white transition ${
            d.status === "met" ? STATE.onTrack.fill
            : d.status === "missed" ? "bg-rose-100 ring-1 ring-inset ring-rose-300 dark:bg-rose-500/15 dark:ring-rose-400/50"
            : d.status === "pending" ? "bg-transparent ring-2 ring-inset ring-gray-400 dark:ring-gray-400"
            : "bg-transparent ring-1 ring-inset ring-dashed ring-gray-300 dark:ring-gray-600"} ${state === "done" && d.status === "met" ? STATE.done.fill : ""}`}>
            {d.status === "met" && <Check size={13} strokeWidth={3} aria-hidden />}
          </span>
          <span className={`text-[10px] leading-none ${d.today ? "font-bold text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-500"}`}>{dayLetter(d.date)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A journey from start to goal with a marker for where you are. */
function Journey({ v, state }) {
  const pos = Math.max(0, Math.min(1, v.pos || 0));
  return (
    <div>
      <div className="relative h-2 rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos * 100)} aria-label="Progress to goal">
        <div className={`h-full rounded-full ${STATE[state].fill}`} style={{ width: `${Math.max(pos * 100, 3)}%` }} />
        <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-gray-900 shadow dark:border-gray-900 dark:bg-white" style={{ left: `${Math.min(97, Math.max(3, pos * 100))}%` }} aria-hidden />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-gray-500 dark:text-gray-400">
        <span>{v.from ? `Start ${v.from}` : `Now ${v.now}`}</span>
        <span>Goal {v.to}</span>
      </div>
    </div>
  );
}

/** The week's sessions as pills, with this week's pace marked. */
function Steps({ v, state }) {
  return (
    <ul className="flex gap-1.5" aria-label={`${v.done} of ${v.total} sessions`}>
      {Array.from({ length: v.total }, (_, i) => (
        <li key={i} className={`h-2.5 flex-1 rounded-full ${i < v.done ? STATE[state].fill : i < v.expected ? "bg-rose-200 dark:bg-rose-500/30" : "bg-gray-200 dark:bg-gray-700"}`} />
      ))}
    </ul>
  );
}

const Visual = ({ g }) => (g.visual.type === "dots" ? <Dots days={g.visual.days} state={g.state} /> : g.visual.type === "bar" ? <Journey v={g.visual} state={g.state} /> : <Steps v={g.visual} state={g.state} />);

/** One goal: its name and state, one plain sentence, where you are, and what to do about it. The whole card opens the goal's page. */
export function GoalCard({ goal: g }) {
  const s = STATE[g.state];
  return (
    <li className={`group relative ${card} p-3.5 pl-4 transition active:scale-[0.99]`}>
      {/* The card is one link (stretched over it); a secondary action sits above it with z-10. */}
      <Link to={g.route} data-goal={g.id} data-state={g.state}
        className="block after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-blue-500">
        <span className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${s.dot}`} aria-hidden />
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{g.label}</span>
          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.chip}`}>
            {g.state === "done" ? <Check size={11} strokeWidth={3} aria-hidden /> : <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />}
            {STATE_LABEL[g.state]}
          </span>
        </div>
        <p className="mt-1.5 flex items-start justify-between gap-2 text-[15px] font-semibold leading-snug">
          <span className="min-w-0">{g.sentence}</span>
          <ChevronRight size={18} className="mt-0.5 shrink-0 text-gray-300 transition group-hover:translate-x-0.5 dark:text-gray-600" aria-hidden />
        </p>
        <div className="mt-3"><Visual g={g} /></div>
        <p className="mt-2.5 text-xs text-gray-500 dark:text-gray-400">{g.nudge}</p>
      </Link>
      {g.action && (
        <Link to={g.action.to} className="relative z-10 mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-blue-50 px-3 text-xs font-semibold text-blue-700 active:scale-95 dark:bg-blue-500/15 dark:text-blue-300">
          <Scale size={14} aria-hidden /> {g.action.label}
        </Link>
      )}
    </li>
  );
}

/** One segment per goal, coloured by state, with the on-track count in a ring beside the headline. */
function Overview({ goals, summary }) {
  const pct = summary.total ? summary.good / summary.total : 0;
  const R = 17, C = 2 * Math.PI * R;
  return (
    <div className="px-1">
      <div className="flex items-center gap-3">
        <svg width="44" height="44" viewBox="0 0 44 44" className="shrink-0 -rotate-90" role="img" aria-label={`${summary.good} of ${summary.total} on track`}>
          <circle cx="22" cy="22" r={R} fill="none" strokeWidth="5" className="stroke-gray-200 dark:stroke-gray-700" />
          <circle cx="22" cy="22" r={R} fill="none" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${C * pct} ${C}`} className={summary.worst ? "stroke-amber-500" : "stroke-emerald-500"} />
          <text x="22" y="22" textAnchor="middle" dominantBaseline="central" transform="rotate(90 22 22)" className="fill-gray-900 text-[13px] font-bold dark:fill-white">{summary.good}/{summary.total}</text>
        </svg>
        <div className="min-w-0">
          <p className="text-base font-bold leading-tight">{summary.headline}</p>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{summary.sub}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {goals.map((g) => <span key={g.id} className={`h-1.5 flex-1 rounded-full ${STATE[g.state].fill}`} />)}
      </div>
    </div>
  );
}

export function GoalTrackerView({ tracker, more = 0 }) {
  const { shown, summary, goals } = tracker;
  return (
    <section aria-label="Goal tracker" className="space-y-3 rounded-3xl bg-gray-50 p-3 dark:bg-gray-800/70">
      <Overview goals={goals} summary={summary} />
      <ul className="space-y-2.5">{shown.map((g) => <GoalCard key={g.id} goal={g} />)}</ul>
      {more > 0 && (
        <Link to={ROUTES.nutritionGoals} className="flex min-h-11 items-center justify-center gap-1 rounded-2xl text-sm font-semibold text-blue-600 dark:text-blue-400">
          See all {summary.total} goals <ChevronRight size={16} aria-hidden />
        </Link>
      )}
    </section>
  );
}

/** A calm card for someone with no goals yet. */
export function SetGoalsCard({ to = ROUTES.nutritionGoals }) {
  return (
    <section aria-label="Goal tracker" className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-blue-600 dark:bg-gray-900 dark:text-blue-300" aria-hidden><Sparkles size={18} /></span>
        <div className="min-w-0">
          <p className="text-base font-bold leading-tight">Set your goals</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Pick a weight, a daily water amount or a few workouts a week. This turns into your goal tracker and tells you how it is going.</p>
          <Link to={to} className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white active:scale-95">Set your goals <ChevronRight size={16} aria-hidden /></Link>
        </div>
      </div>
    </section>
  );
}

/** Same shell, paddings and row heights as the real thing, so nothing jumps when the data arrives. */
export function GoalTrackerSkeleton({ rows = 3 }) {
  return (
    <SkeletonRegion as="section" label="Loading your goals" className="space-y-3 rounded-3xl bg-gray-50 p-3 dark:bg-gray-800/70">
      <div className="px-1">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-4 w-44" /><Skeleton className="h-3.5 w-56 max-w-full" /></div>
        </div>
        <div className="mt-3 flex gap-1">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-1.5 flex-1 rounded-full" />)}</div>
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={`${card} p-3.5 pl-4`}>
            <div className="flex items-center justify-between"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-20 rounded-full" /></div>
            <Skeleton className="mt-2 h-4 w-11/12" /><Skeleton className="mt-1.5 h-4 w-2/3" />
            <Skeleton className="mt-3 h-[34px] w-full" />
            <Skeleton className="mt-2.5 h-3 w-40" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}
