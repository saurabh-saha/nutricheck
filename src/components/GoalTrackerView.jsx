import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownToLine, Check, ChevronLeft, ChevronRight, ListChecks, Plus, Scale, Sparkles, Target, X } from "lucide-react";
import { Skeleton, SkeletonRegion } from "./ui/skeleton";
import { STATE_LABEL } from "../utils/goalTracker";
import { ROUTES } from "../routes";
import GoalCircles from "./GoalCircles";
import { SupplementBadge } from "./AreaBadge";
import NutrientBadge from "./health/NutrientBadge";
import { areaLook } from "../utils/goalLook";
import WeightEntrySheet from "./WeightEntrySheet";

// The Home goal tracker: a headline, a one-glance bar (one segment per goal), then one card per goal. Pure view: the data comes from
// buildGoalTracker (src/utils/goalTracker.js). Colour carries the STATE here (green on track, amber slipping, grey not started, blue
// waiting, teal done), not the area: there is no icon tile per goal.
const STATE = {
  onTrack: { dot: "bg-emerald-500", fill: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  done: { dot: "bg-teal-500", fill: "bg-teal-500", chip: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" },
  almost: { dot: "bg-yellow-400", fill: "bg-yellow-400", chip: "bg-yellow-50 text-yellow-800 ring-1 ring-inset ring-yellow-300 dark:bg-yellow-500/10 dark:text-yellow-200 dark:ring-yellow-500/40" },
  slipping: { dot: "bg-amber-500", fill: "bg-amber-500", chip: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  notStarted: { dot: "bg-gray-400 dark:bg-gray-500", fill: "bg-gray-400 dark:bg-gray-500", chip: "bg-gray-100 text-gray-600 dark:bg-gray-700/60 dark:text-gray-300" },
  waiting: { dot: "bg-indigo-400", fill: "bg-indigo-400", chip: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" },
};
// Inside a group card (F-736): no accent bar, no ring, no shadow; a background-only surface one step darker than the group, with spacing instead of lines.
const LIMIT = /^Under /;
const slideList = "relative flex flex-col rounded-2xl bg-gray-100/80 p-3.5 dark:bg-gray-900/60";
const slide = () => "relative flex flex-col rounded-2xl bg-white p-3.5 pl-4 shadow-sm ring-1 ring-black/5 dark:bg-gray-900/70 dark:ring-white/10";

/**
 * The one goal card (F-735, CTO redesign), the same on Home and the Goals page for every goal.
 *   Row 1: the goal's icon in a tinted circle, its name (plain text, the card is not clickable: F-746); the state chip in the right corner.
 *   Row 2: ONE link, [target][arrow for limits] and the goal in the fewest words ("2.5 L per day"), to the goal's page; for weight, the update icon button at the far end.
 *   Row 3: seven circles (days, or weeks for weight) that fill with progress and tick when done.
 * Everything the visible text no longer says is in the aria-labels. The hide / take controls sit under the card's rows when they apply.
 */
export function GoalCard({ goal: g, index, total, onOpen = () => {}, onTake, list = false }) {
  const s = STATE[g.state];
  const [sheet, setSheet] = useState(false);
  const look = areaLook(g.area);
  const Icon = look.icon;
  const chip = g.chip || STATE_LABEL[g.state];
  const goalLine = g.goalLine || g.title || "";
  return (
    <div role="group" {...(list ? {} : { "aria-roledescription": "slide" })} aria-label={`${list ? "" : `${index + 1} of ${total}: `}${g.sentence}${g.avgAria || ""}. ${chip}`} data-goal={g.id} data-state={g.state} className={list ? slideList : slide()}>
      {!list && <span className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${s.dot}`} aria-hidden data-testid="card-accent" />}
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          {g.area === "supplements" && <SupplementBadge size={28} glyph={16} />}
          {g.area === "nutrition" && <NutrientBadge k={g.id} size={28} glyph={16} />}
          {g.area !== "supplements" && g.area !== "nutrition" && <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${look.tint}`} aria-hidden data-testid="goal-icon"><Icon size={15} className={look.tone} /></span>}
          <span className="min-w-0 truncate text-[15px] font-bold" data-testid="goal-name">{g.label}</span>
        </span>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.chip}`} data-testid="goal-state">
          {g.state === "done" ? <Check size={11} strokeWidth={3} aria-hidden /> : g.state === "almost" ? <span className="h-1.5 w-1.5 rounded-full ring-2 ring-inset ring-yellow-500" aria-hidden /> : <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />}
          {chip}
        </span>
      </div>
      <div className="flex min-h-6 items-center justify-between gap-1" data-testid="goal-line-row">
        {goalLine && (
          <Link to={g.route} onClick={() => onOpen(g)} data-testid="goal-line-link" aria-label={`Goal: ${goalLine.replace(/^Goal /, "").replace(/^./, (c) => c.toLowerCase())}. Open goal details`} title={goalLine}
            className="-my-2.5 flex min-h-11 min-w-0 items-center gap-1.5 rounded-full px-2 -ml-2 cursor-pointer hover:bg-blue-50 active:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 motion-reduce:transition-none dark:hover:bg-blue-500/10 dark:active:bg-blue-500/20">
            <Target size={16} className="shrink-0 text-blue-500 dark:text-blue-300" aria-hidden data-testid="goal-line-icon" />
            {LIMIT.test(goalLine) && <ArrowDownToLine size={16} className="shrink-0 text-blue-500 dark:text-blue-300" aria-hidden data-testid="goal-limit-icon" />}
            <span className="min-w-0 truncate text-sm text-gray-600 dark:text-gray-300" data-testid="goal-line">{goalLine}</span>
          </Link>
        )}
        {g.cta && (
          <button type="button" disabled={g.cta.disabled} onClick={() => setSheet(true)} data-testid="weight-update"
            aria-label={g.cta.disabled ? g.cta.reason : "Update weight"} title={g.cta.disabled ? g.cta.reason : "Update weight"}
            className="relative z-10 -my-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-full text-blue-600 active:scale-90 disabled:text-gray-400 disabled:active:scale-100 dark:text-blue-400 dark:disabled:text-gray-500">
            <span className="relative"><Scale size={18} aria-hidden /><Plus size={10} strokeWidth={3.5} className="absolute -right-1.5 -top-1.5" aria-hidden /></span>
          </button>
        )}
      </div>
      {g.circles && <div className="mt-1"><GoalCircles circles={g.circles} name={g.label} /></div>}
      {g.cta && <WeightEntrySheet open={sheet} onClose={() => setSheet(false)} lastKg={g.chart?.points?.at(-1)?.kg ?? ""} fixDate={null} />}
      {g.action?.kind === "take" && (
        <div className="mt-1 flex items-center">
          <button type="button" onClick={() => onTake?.(g)} className="relative z-10 inline-flex min-h-10 min-w-0 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white active:scale-95">
            <Check size={14} className="shrink-0" aria-hidden /> <span className="truncate">{g.action.label}</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** A calm card for someone with no goals yet. */
export function SetGoalsCard({ to = ROUTES.nutritionGoals, onStart }) {
  return (
    <section aria-label="Goal tracker" className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-blue-600 dark:bg-gray-900 dark:text-blue-300" aria-hidden><Sparkles size={18} /></span>
        <div className="min-w-0">
          <p className="text-base font-bold leading-tight">Set your goals</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Pick a weight, a daily water amount or a few workouts a week. This turns into your goal tracker and tells you how it is going.</p>
          {onStart
            ? <button type="button" onClick={onStart} className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white active:scale-95">Set your goals <ChevronRight size={16} aria-hidden /></button>
            : <Link to={to} className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white active:scale-95">Set your goals <ChevronRight size={16} aria-hidden /></Link>}
        </div>
      </div>
    </section>
  );
}

/** Same shell and card height as the real thing, so nothing jumps when the data arrives. */
export function GoalTrackerSkeleton() {
  return (
    <SkeletonRegion as="section" label="Loading your goals" className="rounded-3xl bg-gray-50 py-2 dark:bg-gray-800/70">
      <div className="flex gap-2.5 px-3 pb-1">
        <div className="h-[236px] shrink-0 basis-[calc(100%-28px)] rounded-2xl bg-white p-3.5 pl-4 dark:bg-gray-900/70">
          <div className="flex items-center justify-between"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-20 rounded-full" /></div>
          <Skeleton className="mt-2.5 h-4 w-11/12" /><Skeleton className="mt-1.5 h-4 w-2/3" />
          <Skeleton className="mt-4 h-[38px] w-full" />
          <Skeleton className="mt-3 h-3 w-40" />
        </div>
        <div className="h-[236px] w-8 shrink-0 rounded-2xl bg-white dark:bg-gray-900/70" />
      </div>
      <div className="mt-1.5 flex h-6 items-center justify-center gap-1.5"><Skeleton className="h-1.5 w-4 rounded-full" /><Skeleton className="h-1.5 w-1.5 rounded-full" /><Skeleton className="h-1.5 w-1.5 rounded-full" /></div>
    </SkeletonRegion>
  );
}
