import { Skeleton, SkeletonRegion } from "./ui/skeleton"
import ListCard, { ListRow } from "./ListCard"
import { MEALS } from "../utils/nutritionTracker"

// Loading placeholders that copy the real cards' shells, paddings and row heights, so when the data arrives the
// page keeps its place. Keep each one next to the card it stands in for: change one, change the other.

// A label on the left, a value on the right, then a thin bar: one macro / body-part row.
const BarRow = ({ onColor = false, label = "text-xs" }) => (
  <div>
    <div className={`flex items-center justify-between ${label === "text-xs" ? "h-4" : "h-[16.5px]"}`}>
      <Skeleton onColor={onColor} className="h-2.5 w-14" /><Skeleton onColor={onColor} className="h-2.5 w-16" />
    </div>
    <div className="mt-0.5"><Skeleton onColor={onColor} className={`${onColor ? "h-1" : "h-1.5"} w-full rounded-full`} /></div>
  </div>
)

/** The ring + bars summary at the top of Track and Workout. */
export function SummarySkeleton({ rows = 4, label = "Loading your day" }) {
  return (
    <SkeletonRegion as="section" label={label} className="flex items-center gap-4 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <Skeleton className="h-[104px] w-[104px] shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-32" /></div>
        {Array.from({ length: rows }, (_, i) => <BarRow key={i} />)}
      </div>
    </SkeletonRegion>
  )
}

/** The blue "Your day" card on Home. */
export function DayCardSkeleton() {
  return (
    <SkeletonRegion as="section" label="Loading your day" className="overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 p-4 text-white shadow-lg">
      <div className="flex h-4 items-center"><Skeleton onColor className="h-3 w-24" /></div>
      <div className="mt-3 flex items-center gap-4">
        <Skeleton onColor className="h-[88px] w-[88px] shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <div className="flex h-[22px] items-center"><Skeleton onColor className="h-4 w-40" /></div>
          <div className="mt-0.5 flex h-5 items-center"><Skeleton onColor className="h-3 w-24" /></div>
          <div className="mt-2 space-y-1.5">
            {[0, 1, 2].map((i) => <BarRow key={i} onColor label="text-[11px]" />)}
          </div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-1.5">
        {MEALS.map((m) => <Skeleton key={m.key} onColor className="h-[52.5px] rounded-xl" />)}
      </div>
      <Skeleton onColor className="mt-4 h-11 rounded-2xl" />
    </SkeletonRegion>
  )
}

/** The Water card (Home and Track). */
export function WaterCardSkeleton() {
  return (
    <SkeletonRegion as="section" label="Loading water" className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex h-5 items-center justify-between"><Skeleton className="h-3 w-12" /><Skeleton className="h-3 w-24" /></div>
          <div className="mt-1.5"><Skeleton className="h-2 w-full rounded-full" /></div>
        </div>
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-9 w-6 rounded-b-lg rounded-t-sm" />)}
      </div>
      <div className="mt-1 flex h-4 items-center"><Skeleton className="h-2.5 w-52" /></div>
    </SkeletonRegion>
  )
}

/** The Meditation card (Home and Track). */
export function MeditationCardSkeleton() {
  return (
    <SkeletonRegion as="section" label="Loading meditation" className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex h-5 items-center justify-between"><Skeleton className="h-3 w-20" /><Skeleton className="h-3 w-20" /></div>
          <div className="mt-1.5"><Skeleton className="h-2 w-full rounded-full" /></div>
        </div>
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex gap-1">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-6 w-6 rounded-full" />)}</div>
        <Skeleton className="h-10 w-28 shrink-0 rounded-full" />
      </div>
      <div className="mt-1 flex h-4 items-center"><Skeleton className="h-2.5 w-24" /></div>
    </SkeletonRegion>
  )
}

/** The Meditate page: the timer card and the week card. */
export function MeditatePageSkeleton() {
  return (
    <div className="space-y-4">
      <SkeletonRegion as="section" label="Loading meditation" className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
        <div className="flex h-5 items-center justify-between"><Skeleton className="h-3 w-24" /><Skeleton className="h-3 w-20" /></div>
        <div className="mt-2"><Skeleton className="h-2 w-full rounded-full" /></div>
        <div className="mt-4 flex justify-center"><Skeleton className="h-12 w-40" /></div>
        <div className="mt-4 flex justify-center gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-14 rounded-full" />)}</div>
        <Skeleton className="mt-4 h-12 w-full rounded-2xl" />
      </SkeletonRegion>
      <CardSkeleton label="Loading the week"><Skeleton className="h-8 w-full" /></CardSkeleton>
    </div>
  )
}

/** One row of a ListCard: icon + two lines, optionally an Add pill. */
const ItemRow = ({ pill = false }) => (
  <div className="flex items-center gap-3 rounded-2xl bg-white/60 p-1.5 dark:bg-gray-900/40">
    <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
    <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-3 w-3/5" /><Skeleton className="h-2.5 w-4/5" /></div>
    {pill && <Skeleton className="h-7 w-14 rounded-full" />}
  </div>
)

/** The four meals on Track. */
export function MealsSkeleton() {
  return (
    <ListCard aria-label="Loading meals" aria-busy="true" role="status">
      {MEALS.map((m, i) => (
        <ListRow key={m.key} first={i === 0}>
          <div className="flex h-8 items-center gap-2">
            <Skeleton className="h-[18px] w-[18px]" /><Skeleton className="h-4 w-20" />
            <Skeleton className="ml-auto h-7 w-16 rounded-full" />
          </div>
        </ListRow>
      ))}
    </ListCard>
  )
}

/** A bar chart card: This week + chips + 7 bars (Track's week and Workout's week). */
export function WeekChartSkeleton({ chart = 140, chips = 5, sub = false }) {
  const heights = [40, 65, 30, 80, 55, 70, 45]
  return (
    <SkeletonRegion as="section" label="Loading this week" className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex h-6 items-center justify-between"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-36" /></div>
      {sub && <div className="mt-1 flex h-4 items-center"><Skeleton className="h-2.5 w-56 max-w-full" /></div>}
      <div className="-mx-1 mt-3 flex gap-1.5 px-1">
        {Array.from({ length: chips }, (_, i) => <Skeleton key={i} className="h-6 w-16 shrink-0 rounded-full" />)}
      </div>
      <div className="relative mt-4" style={{ height: chart + 22 }}>
        <div className="absolute inset-x-0 top-0 flex items-end justify-between gap-2" style={{ height: chart }}>
          {heights.map((h, i) => <Skeleton key={i} className="flex-1 rounded-b-none rounded-t-lg" style={{ height: `${h}%` }} />)}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-between gap-2">
          {heights.map((_, i) => <span key={i} className="flex h-4 flex-1 items-center justify-center"><Skeleton className="h-2.5 w-2.5" /></span>)}
        </div>
      </div>
    </SkeletonRegion>
  )
}

/** "This week by body part" on Home. */
export function MuscleProgressSkeleton({ rows = 6 }) {
  return (
    <SkeletonRegion as="section" label="Loading this week's progress" className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-1 flex h-4 items-center justify-between px-1"><Skeleton className="h-3 w-24" /><Skeleton className="h-2.5 w-24" /></div>
      <div className="flex h-4 items-center px-1"><Skeleton className="h-2.5 w-40" /></div>
      <div className="mt-1.5 space-y-1.5">
        {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}
      </div>
    </SkeletonRegion>
  )
}

/** A soft ListCard of exercise rows (today's plan, logged exercises). */
export function ExerciseListSkeleton({ rows = 4, label = "Loading exercises" }) {
  return (
    <ListCard role="status" aria-busy="true" aria-label={label}>
      <ListRow first>
        <div className="flex h-8 items-center gap-2"><Skeleton className="h-6 w-6" /><Skeleton className="h-4 w-24" /></div>
        <div className="mt-2 space-y-1.5">{Array.from({ length: rows }, (_, i) => <ItemRow key={i} pill />)}</div>
      </ListRow>
    </ListCard>
  )
}

/** "Your lifts" style list card. */
export function LiftsSkeleton({ rows = 3 }) {
  return (
    <SkeletonRegion as="section" label="Loading your lifts" className="rounded-3xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex h-6 items-center gap-2"><Skeleton className="h-4 w-4" /><Skeleton className="h-4 w-24" /></div>
      <div className="mt-2 divide-y divide-gray-100 dark:divide-gray-700">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-2.5">
            <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-2.5 w-4/5" /><Skeleton className="h-2.5 w-1/4" /></div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  )
}

/** A Card from GoalParts (title row + body). `children` are the body's placeholder blocks. */
export function CardSkeleton({ children, label = "Loading" }) {
  return (
    <SkeletonRegion as="section" label={label} className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="mb-3 flex h-5 items-center gap-2"><Skeleton className="h-4 w-4" /><Skeleton className="h-3 w-28" /></div>
      {children}
    </SkeletonRegion>
  )
}

/** A link card on Profile: icon, two lines, chevron. */
export function LinkCardSkeleton() {
  return (
    <SkeletonRegion as="div" label="Loading" className="flex items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <Skeleton className="h-10 w-10 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-56 max-w-full" /></div>
    </SkeletonRegion>
  )
}

/** A History list: day cards with a header and a few entries each. */
export function HistorySkeleton({ groups = 3, rows = 3 }) {
  return (
    <SkeletonRegion label="Loading your history" className="space-y-4">
      {Array.from({ length: groups }, (_, g) => (
        <div key={g} className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="flex h-9 items-center justify-between bg-gray-100 px-3 dark:bg-gray-800"><Skeleton className="h-3 w-32" /><Skeleton className="h-3 w-16" /></div>
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-3 w-3/5" /><Skeleton className="h-2.5 w-4/5" /></div>
                <Skeleton className="h-4 w-10" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </SkeletonRegion>
  )
}

/** Profile: the "You" card with its four tiles. */
export function YouCardSkeleton() {
  const Tile = () => (
    <div className="rounded-2xl bg-white p-3 dark:bg-gray-900">
      <div className="flex h-4 items-center"><Skeleton className="h-2.5 w-12" /></div>
      <div className="mt-0.5 flex h-7 items-center"><Skeleton className="h-6 w-16" /></div>
      <div className="mt-0.5 flex h-4 items-center"><Skeleton className="h-2.5 w-24" /></div>
    </div>
  )
  return (
    <CardSkeleton label="Loading your details">
      <div className="grid grid-cols-2 gap-2"><Tile /><Tile /><Tile /><Tile /></div>
    </CardSkeleton>
  )
}

/** Nutrition targets: Activity, Goal weight, Daily targets and Water cards. */
export function NutritionSkeleton() {
  return (
    <>
      <CardSkeleton label="Loading how active you are">
        <div className="-mx-1 flex gap-2 px-1 pb-1">
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[95px] w-24 shrink-0 rounded-2xl" />)}
        </div>
      </CardSkeleton>
      <CardSkeleton label="Loading your goal weight">
        <div className="flex items-end justify-between"><Skeleton className="h-10 w-24" /><Skeleton className="h-8 w-20 rounded-full" /></div>
        <Skeleton className="mt-3 h-2 rounded-full" />
        <div className="mt-1 flex h-4 items-center justify-between"><Skeleton className="h-2.5 w-10" /><Skeleton className="h-2.5 w-16" /><Skeleton className="h-2.5 w-10" /></div>
        <Skeleton className="mt-4 h-16 rounded-xl" />
        <Skeleton className="mt-3 h-[68px] rounded-2xl" />
      </CardSkeleton>
      <CardSkeleton label="Loading your daily targets">
        <Skeleton className="h-3 rounded-full" />
        <div className="mt-1.5 flex h-4 items-center justify-between"><Skeleton className="h-2.5 w-16" /><Skeleton className="h-2.5 w-16" /><Skeleton className="h-2.5 w-16" /></div>
        <div className="mt-4 space-y-4">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i}>
              <div className="flex h-7 items-center justify-between"><Skeleton className="h-4 w-20" /><Skeleton className="h-5 w-16" /></div>
              <Skeleton className="mt-1 h-2 rounded-full" />
              <div className="flex h-4 items-center"><Skeleton className="h-2.5 w-44" /></div>
            </div>
          ))}
        </div>
      </CardSkeleton>
      <CardSkeleton label="Loading water">
        <div className="flex h-7 items-center justify-between"><Skeleton className="h-4 w-24" /><Skeleton className="h-5 w-16" /></div>
        <Skeleton className="mt-1 h-2 rounded-full" />
        <div className="flex h-7 items-center"><Skeleton className="h-2.5 w-64 max-w-full" /></div>
      </CardSkeleton>
    </>
  )
}

/** Gym planner: the one-line summary of the answers, then the week (day chips and a day's exercises). */
export function PlannerSkeleton() {
  return (
    <>
      <SkeletonRegion label="Loading your plan" className="flex h-[60px] items-center gap-3 rounded-2xl bg-gray-50 p-3 dark:bg-gray-800/70">
        <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-56 max-w-full" /></div>
        <Skeleton className="h-4 w-16" />
      </SkeletonRegion>
      <SkeletonRegion label="Loading your week" className="space-y-3">
        <div className="flex h-7 items-center justify-between"><Skeleton className="h-5 w-28" /><Skeleton className="h-6 w-36 rounded-full" /></div>
        <div className="space-y-3">
          <div className="flex gap-1.5">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[52px] w-[72px] shrink-0 rounded-2xl" />)}</div>
          <div className="rounded-2xl bg-white p-3 dark:bg-gray-900">
            <div className="flex h-6 items-center justify-between"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div>
            <div className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 py-2.5">
                  <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-3 w-3/5" /><Skeleton className="h-2.5 w-1/3" /></div>
                  <Skeleton className="h-3 w-12" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </SkeletonRegion>
    </>
  )
}

/** The body of a Home widget (HomeWidget in components/HomeWidget.jsx): a big line, a bar, a small line. Same heights as the real bodies. */
export function WidgetBodySkeleton() {
  return (
    <div className="mt-3">
      <div className="flex h-7 items-center"><Skeleton className="h-5 w-32" /></div>
      <Skeleton className="mt-1.5 h-2 w-full rounded-full" />
      <div className="mt-1.5 flex h-4 items-center"><Skeleton className="h-2.5 w-40 max-w-full" /></div>
    </div>
  )
}
