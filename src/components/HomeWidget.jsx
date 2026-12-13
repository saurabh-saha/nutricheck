import { createElement } from "react";
import { Link } from "react-router-dom";
import { Skeleton, SkeletonRegion } from "./ui/skeleton";
import Sparkline from "./Sparkline";

// The two tile shapes on Home, so every tile looks the same: HomeTile (the four "how is your day going" tiles, 2 across)
// and MiniTile (the four small ones in "your week" and "your goals", 4 across).
const TONES = {
  blue: "bg-blue-500",
  sky: "bg-sky-500",
  orange: "bg-orange-500",
  violet: "bg-violet-500",
  teal: "bg-teal-500",
  rose: "bg-rose-500",
  slate: "bg-slate-500",
};
const VERDICT = {
  good: "text-emerald-600 dark:text-emerald-400",
  ok: "text-gray-900 dark:text-white",
  low: "text-amber-600 dark:text-amber-400",
  none: "text-gray-500 dark:text-gray-400",
};
const shell = "rounded-3xl bg-gray-50 dark:bg-gray-800/70";

const IconTile = ({ icon, tone, size = "h-8 w-8", glyph = 16 }) => (
  <span className={`grid ${size} shrink-0 place-items-center rounded-xl text-white ${TONES[tone] || TONES.blue}`} aria-hidden>
    {createElement(icon, { size: glyph })}
  </span>
);

/**
 * A "how is your day going" tile: icon, title, one headline number, a thin bar and a short caption.
 * The whole tile is one link (the title link is stretched over it); `action` is an optional small button at the end of the number line (it needs `relative z-10` to sit above the link; no tile uses one now).
 * While `loading` the real title stays and the numbers show a skeleton of the same size.
 */
export function HomeTile({ title, icon, tone = "blue", to, loading = false, value, unit, pct = 0, bar, caption, action }) {
  const head = (
    <div className="flex items-center gap-1.5">
      <IconTile icon={icon} tone={tone} />
      <Link to={to} aria-label={`Open ${title}`} className="-my-3 min-w-0 flex-1 truncate py-3 text-[13px] font-semibold after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-blue-500">{title}</Link>
    </div>
  );
  if (loading) {
    return (
      <SkeletonRegion as="section" label={`Loading ${title}`} className={`relative ${shell} p-3.5`}>
        {head}
        <div className="mt-2 flex h-7 items-center"><Skeleton className="h-5 w-20" /></div>
        <Skeleton className="mt-1.5 h-1.5 w-full rounded-full" />
        <div className="mt-1.5 flex h-4 items-center"><Skeleton className="h-2.5 w-24" /></div>
      </SkeletonRegion>
    );
  }
  return (
    <section className={`relative ${shell} p-3.5 transition active:scale-[0.99]`} aria-label={title}>
      {head}
      <div className="mt-2 flex h-7 items-center justify-between gap-2">
        <p className="flex min-w-0 items-baseline gap-1 truncate"><b className="text-xl leading-6 tabular-nums">{value}</b>{unit && <span className="truncate text-xs text-gray-500 dark:text-gray-400">{unit}</span>}</p>
        {action}
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${title} progress`}>
        <div className={`h-full rounded-full transition-all ${bar || TONES[tone]}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 flex h-4 items-center truncate text-[11px] text-gray-500 dark:text-gray-400">{caption}</p>
    </section>
  );
}

/**
 * A small tile for four-across rows: an icon, an optional trend line, one number and the area's name. The whole tile is a link.
 * `spark` ({ values, goal }) draws the last days; `verdict` colours the number and the line; `hint` is read by screen readers.
 */
export function MiniTile({ title, icon, tone = "blue", to, loading = false, value, spark, verdict = "none", hint }) {
  const inner = (
    <>
      <IconTile icon={icon} tone={tone} size="h-7 w-7" glyph={15} />
      {loading ? <Skeleton className="mt-2 h-6 w-14" />
        : spark ? <span className="mt-1 block h-6"><Sparkline values={spark.values} goal={spark.goal} verdict={verdict} width={64} height={24} /></span>
        : <span className="mt-1 block h-6" aria-hidden />}
      {loading ? <Skeleton className="mt-1.5 h-3.5 w-10" /> : <span className={`mt-0.5 block text-sm font-bold leading-5 tabular-nums ${VERDICT[verdict]}`}>{value}</span>}
      <span className="block text-[11px] leading-4 text-gray-500 dark:text-gray-400">{title}</span>
    </>
  );
  const cls = `flex min-w-0 flex-col items-center ${shell} px-1 py-2.5 text-center`;
  if (loading) return <SkeletonRegion as="div" label={`Loading ${title}`} className={cls}>{inner}</SkeletonRegion>;
  return (
    <Link to={to} aria-label={hint ? `${title}: ${hint}` : title} className={`${cls} active:scale-[0.97] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}>{inner}</Link>
  );
}
