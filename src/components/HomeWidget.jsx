import { createElement } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Skeleton, SkeletonRegion } from "./ui/skeleton";
import { WidgetBodySkeleton } from "./skeletons";
import Sparkline from "./Sparkline";

// One look for every tile on Home (same radius, padding, icon tile, title row and chevron as WaterCard and MeditationCard).
const TONES = {
  blue: "bg-blue-500",
  sky: "bg-sky-500",
  orange: "bg-orange-500",
  violet: "bg-violet-500",
  teal: "bg-teal-500",
  rose: "bg-rose-500",
  slate: "bg-slate-500",
  done: "bg-emerald-500",
};

/**
 * The shell of a Home widget: icon tile, title, a chevron into the page, and the page's own summary as children.
 * The whole tile is one link (the title link is stretched over it); anything inside `children` that needs its own
 * tap target must be `relative z-10`. While `loading` the real title stays and the body shows a skeleton of the same size.
 */
export default function HomeWidget({ title, icon, tone = "blue", to, loading = false, children }) {
  const row = (
    <div className="flex items-center gap-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white ${TONES[tone] || TONES.blue}`}>
        {createElement(icon, { size: 20, "aria-hidden": true })}
      </span>
      <Link to={to} aria-label={`Open ${title}`} className="min-w-0 flex-1 truncate text-sm font-semibold after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-blue-500">
        {title}
      </Link>
      <ChevronRight size={20} className="shrink-0 text-gray-400 dark:text-gray-500" aria-hidden />
    </div>
  );

  if (loading) {
    return (
      <SkeletonRegion as="section" label={`Loading ${title}`} className="relative rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
        {row}
        <WidgetBodySkeleton />
      </SkeletonRegion>
    );
  }
  return (
    <section className="relative rounded-3xl bg-gray-50 p-4 transition active:scale-[0.99] dark:bg-gray-800/70" aria-label={title}>
      {row}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** The line used in every body: a big value, a thin bar, a small caption. All three optional, heights fixed so tiles line up. */
export function WidgetStat({ value, unit, pct, tone = "bg-blue-500", caption }) {
  return (
    <>
      <p className="flex h-7 items-baseline gap-1.5 truncate"><b className="text-xl leading-7 tabular-nums">{value}</b>{unit && <span className="text-sm text-gray-500 dark:text-gray-400">{unit}</span>}</p>
      {pct !== undefined && (
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="mt-1.5 flex min-h-4 items-center text-xs text-gray-500 dark:text-gray-400">{caption}</p>
    </>
  );
}

const VERDICT = {
  good: "text-emerald-600 dark:text-emerald-400",
  ok: "text-gray-500 dark:text-gray-400",
  low: "text-amber-600 dark:text-amber-400",
  none: "text-gray-500 dark:text-gray-400",
};

/**
 * One card with a row per area (Body, Mind, Hydration, Nutrition): icon tile, name, a line of text, a chevron into its page.
 * Used for "Set your goals" and for the week's review. rows: [{ id, title, icon, tone, text, verdict?, to }]; `loading` keeps the rows' places.
 */
export function RowsCard({ label, rows, loading = false }) {
  const shell = "rounded-3xl bg-gray-50 p-2 dark:bg-gray-800/70";
  if (loading) {
    return (
      <SkeletonRegion as="section" label={`Loading ${label}`} className={`${shell} divide-y divide-gray-200 dark:divide-gray-700`}>
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-3 px-2 py-2.5">
            <Skeleton className="h-10 w-10 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1"><Skeleton className="h-3.5 w-24" /><Skeleton className="mt-1.5 h-2.5 w-48 max-w-full" /></div>
          </div>
        ))}
      </SkeletonRegion>
    );
  }
  return (
    <section aria-label={label} className={shell}>
      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
        {rows.map(({ id, title, icon, tone, text, verdict = "none", to, spark }) => (
          <li key={id}>
            <Link to={to} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 active:bg-gray-100/70 dark:active:bg-gray-700/40">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white ${TONES[tone] || TONES.blue}`}>{createElement(icon, { size: 20, "aria-hidden": true })}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{title}</span>
                {spark
                  ? <span className="block truncate text-[11px] text-gray-500 dark:text-gray-400">{spark.label}</span>
                  : <span className={`block text-xs ${VERDICT[verdict]}`}>{text}</span>}
              </span>
              {spark && (
                <>
                  <Sparkline values={spark.values} goal={spark.goal} verdict={verdict} />
                  <span className={`w-12 shrink-0 text-right text-base font-bold tabular-nums ${VERDICT[verdict]}`}>{spark.stat}</span>
                  <span className="sr-only">{text}</span>
                </>
              )}
              <ChevronRight size={20} className="shrink-0 text-gray-400 dark:text-gray-500" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
