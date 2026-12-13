import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, ListChecks, Plus, Scale, Sparkles, X } from "lucide-react";
import { Skeleton, SkeletonRegion } from "./ui/skeleton";
import { STATE_LABEL, deckBadge } from "../utils/goalTracker";
import { ROUTES } from "../routes";
import GoalCircles from "./GoalCircles";
import { SupplementBadge } from "./AreaBadge";
import NutrientBadge from "./health/NutrientBadge";
import { areaLook, circleFill } from "../utils/goalLook";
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
const slideList = "relative flex flex-col rounded-2xl bg-gray-100/80 p-3.5 dark:bg-gray-900/60";
// Width of a slide: the row minus a peek, so the next card shows at the edge; alone it fills the row, so it sits centred between equal insets.
const PEEK = "basis-[calc(100%-28px)] sm:basis-[60%] lg:basis-[48%]";
const slide = (solo) => `relative flex shrink-0 ${solo ? "basis-full" : PEEK} snap-start flex-col rounded-2xl bg-white p-3.5 pl-4 shadow-sm ring-1 ring-black/5 dark:bg-gray-900/70 dark:ring-white/10`;

/**
 * The one goal card (F-735, CTO redesign), the same on Home and the Goals page for every goal.
 *   Row 1: the goal's icon in a tinted circle, its name (the link to the goal), "New" beside it; the state chip in the right corner.
 *   Row 2: the goal in the fewest words ("2.5 L per day"); for weight, the small update icon beside it.
 *   Row 3: seven circles (days, or weeks for weight) that fill with progress and tick when done.
 * Everything the visible text no longer says is in the aria-labels. The hide / take controls sit under the card's rows when they apply.
 */
export function GoalCard({ goal: g, index, total, isNew, onOpen = () => {}, onSnooze, onTake, list = false, snoozedUntil = 0, onUnsnooze }) {
  const s = STATE[g.state];
  const [sheet, setSheet] = useState(false);
  const look = areaLook(g.area);
  const Icon = look.icon;
  const until = snoozedUntil ? new Date(snoozedUntil).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "";
  const chip = g.chip || STATE_LABEL[g.state];
  const goalLine = g.goalLine || g.title || "";
  return (
    <div {...(list ? {} : { role: "group", "aria-roledescription": "slide", "aria-label": `${index + 1} of ${total}` })} data-goal={g.id} data-state={g.state} className={list ? slideList : slide(false)}>
      {!list && <span className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${s.dot}`} aria-hidden data-testid="card-accent" />}
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          {g.area === "supplements" && <SupplementBadge size={28} glyph={16} />}
          {g.area === "nutrition" && <NutrientBadge k={g.id} size={28} glyph={16} />}
          {g.area !== "supplements" && g.area !== "nutrition" && <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${look.tint}`} aria-hidden data-testid="goal-icon"><Icon size={15} className={look.tone} /></span>}
          <Link to={g.route} onClick={() => onOpen(g)} aria-label={`${g.sentence}${g.avgAria || ""}. ${chip}`} data-testid="goal-text" className="min-w-0 truncate text-[15px] font-bold after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-blue-500">{g.label}</Link>
          {isNew && <span className="inline-flex shrink-0 items-center rounded-full bg-blue-600 px-1.5 py-px text-[10px] font-bold text-white" data-testid="new-dot">New</span>}
        </span>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.chip}`} data-testid="goal-state">
          {g.state === "done" ? <Check size={11} strokeWidth={3} aria-hidden /> : g.state === "almost" ? <span className="h-1.5 w-1.5 rounded-full ring-2 ring-inset ring-yellow-500" aria-hidden /> : <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />}
          {chip}
        </span>
      </div>
      <div className="flex min-h-6 items-center gap-1" data-testid="goal-line-row">
        <p className="min-w-0 truncate text-sm text-gray-600 dark:text-gray-300" data-testid="goal-line">{goalLine}</p>
        {g.cta && (
          <button type="button" disabled={g.cta.disabled} onClick={() => setSheet(true)} data-testid="weight-update"
            aria-label={g.cta.disabled ? g.cta.reason : "Update weight"} title={g.cta.disabled ? g.cta.reason : "Update weight"}
            className="relative z-10 -my-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-full text-blue-600 active:scale-90 disabled:text-gray-400 disabled:active:scale-100 dark:text-blue-400 dark:disabled:text-gray-500">
            <span className="relative"><Scale size={18} aria-hidden /><Plus size={10} strokeWidth={3.5} className="absolute -right-1.5 -top-1.5" aria-hidden /></span>
          </button>
        )}
      </div>
      {g.circles && <div className="mt-1"><GoalCircles circles={g.circles} fill={circleFill(g)} name={g.label} /></div>}
      {g.cta && <WeightEntrySheet open={sheet} onClose={() => setSheet(false)} lastKg={g.chart?.points?.at(-1)?.kg ?? ""} fixDate={null} />}
      {(g.action?.kind === "take" || list || g.state !== "slipping") && (g.action?.kind === "take" || (list && until) || (!list && g.state !== "slipping")) && (
        <div className="mt-1 flex items-center justify-between gap-2">
          {g.action?.kind === "take" ? (
            <button type="button" onClick={() => onTake?.(g)} className="relative z-10 inline-flex min-h-10 min-w-0 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white active:scale-95">
              <Check size={14} className="shrink-0" aria-hidden /> <span className="truncate">{g.action.label}</span>
            </button>
          ) : <span />}
          {list ? (until && (
            <span className="relative z-10 flex min-w-0 shrink-0 flex-col items-end text-right">
              <span className="text-[11px] text-gray-500 dark:text-gray-400">Hidden from Home until {until}</span>
              <button type="button" onClick={() => onUnsnooze(g)} className="inline-flex min-h-11 items-center text-xs font-semibold text-blue-600 active:scale-95 dark:text-blue-400">Show on Home again</button>
            </span>
          )) : g.state === "slipping" ? null : ( // slipping goals stay on Home until they stop slipping (F-732)
            <button type="button" onClick={() => onSnooze(g)} aria-label={`Hide ${g.label} for 7 days`}
              className="relative z-10 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold text-gray-500 hover:bg-gray-100 active:scale-95 dark:text-gray-400 dark:hover:bg-gray-800">
              <X size={14} aria-hidden /> Hide for 7 days
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The Home section label with the way to everything on the same row (F-733, CTO decision after release): "GOAL TRACKER" at the left; at the right
 * the "N new" badge (only when N > 0) and ONE "See all goals" button, icon only below 640 px (44x44 tap area), icon and text from 640 px.
 */
export function GoalHead({ badge = "", showLink = false }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-2" data-testid="goal-header">
      <h2 id="home-goals" className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Goal tracker</h2>
      <span className="flex shrink-0 items-center gap-2">
        {badge && <span className="inline-flex min-h-6 items-center rounded-full bg-blue-600 px-2.5 text-xs font-bold text-white" data-testid="goal-badge">{badge}</span>}
        {showLink && (
          <Link to={ROUTES.goals} aria-label="See all goals" title="See all goals" data-testid="see-all-goals"
            className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-blue-700 active:scale-95 sm:bg-blue-50 sm:px-3 dark:text-blue-300 sm:dark:bg-blue-500/15">
            <ListChecks size={20} aria-hidden />
            <span className="hidden text-xs font-semibold sm:inline">See all goals</span>
            <ChevronRight size={14} aria-hidden className="hidden sm:inline" />
          </Link>
        )}
      </span>
    </div>
  );
}

/** The last slide: nothing new, when to look again, and the way to everything. */
function CaughtUpCard({ summary, next, index, total, solo }) {
  return (
    <div role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${total}`} data-testid="caught-up" className={`${slide(solo)} items-center justify-center text-center`}>
      <span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" aria-hidden><Check size={22} strokeWidth={3} /></span>
      <p className="mt-3 text-base font-bold">All caught up</p>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">No new goal updates. Next check {next}.</p>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{summary.headline}</p>
    </div>
  );
}

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const SEEN_AFTER_MS = 1500;

/**
 * The Home goal tracker: a header line (overall, and a badge), then ONE goal at a time in a swipeable row (scroll-snap, the next card peeks),
 * arrows on desktop, dots, arrow keys. `goals`: the deck, in order. `newIds`: goals that are new. onSeen / onSnooze save to the device.
 */
export function GoalTrackerView({ goals, summary, newIds, next, onSeen, onSnooze, onTake }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(() => new Set());
  const caughtUp = !goals.some((g) => g.state === "slipping"); // F-732: "All caught up" never shows while a goal is slipping
  const total = goals.length + (caughtUp ? 1 : 0); // + the "all caught up" slide
  const index = Math.min(active, total - 1);

  const markSeen = (g) => { setSeen((s) => new Set(s).add(g.id)); onSeen(g); };

  // The card an arrow or dot asked for. While it scrolls there, scroll events do not overrule it: on a wide screen several cards fit, so
  // the last cards cannot all be scrolled to their own start (the row stops at its end) and the scroll position alone cannot say which one is "current".
  const intent = useRef(null);
  const intentTimer = useRef(0);
  useEffect(() => () => clearTimeout(intentTimer.current), []);

  const onScroll = () => {
    if (intent.current !== null) return;
    const el = track.current; if (!el) return;
    const first = el.firstElementChild; if (!first) return;
    const step = first.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || "0");
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setActive(atEnd ? total - 1 : Math.round(el.scrollLeft / step));
  };
  const goTo = (i) => {
    const el = track.current; if (!el) return;
    const to = Math.max(0, Math.min(total - 1, i));
    const kid = el.children[to];
    let left = kid ? kid.offsetLeft - el.offsetLeft : 0;
    // Going back must always move: if that card's start is where the row already is (or beyond its end), step back by one card instead.
    if (to < index && left >= el.scrollLeft - 1) {
      const first = el.firstElementChild;
      const step = (first ? first.getBoundingClientRect().width : 0) + parseFloat(getComputedStyle(el).columnGap || "0");
      left = Math.max(0, el.scrollLeft - (step || el.clientWidth));
    }
    setActive(to);
    intent.current = to;
    clearTimeout(intentTimer.current);
    intentTimer.current = setTimeout(() => { intent.current = null; }, reduced() ? 60 : 700);
    el.scrollTo({ left, behavior: reduced() ? "auto" : "smooth" });
  };

  // A goal counts as seen once it has been the visible card for a moment.
  const current = goals[index];
  useEffect(() => {
    if (!current || seen.has(current.id)) return undefined;
    const t = setTimeout(() => markSeen(current), SEEN_AFTER_MS);
    return () => clearTimeout(t);
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const unseenNew = goals.filter((g) => newIds.has(g.id) && !seen.has(g.id)).length;
  const badge = deckBadge({ newCount: unseenNew, count: goals.length });

  return (
    <>
    <GoalHead badge={badge} showLink />
    <section aria-label="Goal tracker" className="rounded-3xl bg-gray-50 py-2 dark:bg-gray-800/70">
      <div className="relative">
        <div ref={track} onScroll={onScroll} tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Your goals, swipe for the next one"
          onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); } }}
          className="flex snap-x snap-mandatory scroll-px-3 gap-2.5 overflow-x-auto scroll-smooth px-3 pb-1 [scrollbar-width:none] motion-reduce:scroll-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 [&::-webkit-scrollbar]:hidden">
          {goals.map((g, i) => <GoalCard key={g.id} goal={g} index={i} total={total} isNew={newIds.has(g.id) && !seen.has(g.id)} onOpen={markSeen} onSnooze={onSnooze} onTake={onTake} />)}
          {caughtUp && <CaughtUpCard summary={summary} next={next} index={goals.length} total={total} solo={goals.length === 0} />}
        </div>
        {goals.length > 0 && [["Previous goal", -1, "left-1"], ["Next goal", 1, "right-1"]].map(([label, dir, pos]) => (
          <button key={label} type="button" aria-label={label} onClick={() => goTo(index + dir)} disabled={index + dir < 0 || index + dir > total - 1}
            className={`absolute top-1/2 ${pos} z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white text-gray-700 shadow ring-1 ring-black/10 enabled:hover:bg-gray-50 disabled:opacity-0 sm:grid dark:bg-gray-800 dark:text-gray-200 dark:ring-white/10`}>
            {dir < 0 ? <ChevronLeft size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
          </button>
        ))}
      </div>
      {goals.length > 0 && <div className="mt-1.5 flex items-center justify-center" role="tablist" aria-label="Pick a goal">
        {Array.from({ length: total }, (_, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === index} aria-label={`Go to ${i < goals.length ? goals[i].label : "all caught up"}`} onClick={() => goTo(i)} className="grid h-11 min-w-11 place-items-center">
            <span className={`h-1.5 rounded-full transition-all ${i === index ? "w-4 bg-gray-700 dark:bg-gray-200" : "w-1.5 bg-gray-300 dark:bg-gray-600"}`} />
          </button>
        ))}
      </div>}
    </section>
    </>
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
