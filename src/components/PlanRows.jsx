import { Check, Plus, TrendingDown, TrendingUp, FastForward } from "lucide-react"
import { toast } from "../hooks/use-toast"
import ExerciseIcon from "./ExerciseIcon"
import { ListRow } from "./ListCard"
import { doneSets, loggedSetsFor } from "../utils/planDisplay"
import { setsSummary } from "../utils/workoutStats"

/**
 * Planned exercises as plain rows, like meals on Track: icon, name, and how many of its planned sets are done
 * ("0/4", "2/4"; green with a tick once complete). Tap one to open the add sheet with its remaining sets filled in; the small + says so.
 *   exercises: plan exercises   cards: the day's logged cards
 */
// Week adjustments: fewer sets (done earlier), catching up (behind), brought forward (from a later day).
const TITLE = { less: "Fewer sets today", more: "Catching up", ahead: "Brought forward" }
const TONE = {
  less: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  more: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  ahead: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
}

// preview: a day that hasn't happened yet: just the planned sets, nothing to log (a tap opens how to do it).
export default function PlanRows({ exercises, cards, onOpen, onHowTo, first = true, preview = false }) {
  return exercises.map((ex, i) => {
    const done = doneSets(ex, cards)
    const did = preview ? "" : setsSummary(loggedSetsFor(ex, cards))
    return (
      <ListRow key={ex.id} first={first && i === 0} flush>
        <button type="button" onClick={() => onOpen(ex, done)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left active:bg-gray-100/70 dark:active:bg-gray-700/40">
          {/* The icon opens how to do it (form cues, and the video when there is one) */}
          {onHowTo
            ? <span role="button" tabIndex={0} aria-label={`How to do ${ex.name}`} title="How to do it"
                onClick={(e) => { e.stopPropagation(); onHowTo(ex) }} onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onHowTo(ex) } }}
                className="relative -m-2.5 rounded-xl p-2.5 active:bg-blue-50 dark:active:bg-blue-900/30">
                <ExerciseIcon id={ex.id} category={ex.part} size={26} />
                {ex.hasVideo && <span aria-hidden className="absolute right-[3px] top-1/2 grid h-3.5 w-3.5 -translate-y-1/2 place-items-center rounded-full bg-blue-600 text-[7px] text-white ring-2 ring-gray-50 dark:ring-gray-800">▶</span>}
              </span>
            : <ExerciseIcon id={ex.id} category={ex.part} size={26} />}
          <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-semibold">{ex.name}</span>
            {/* Adjusted to the week: a small icon; tap it for why */}
            {ex.adjust && (
              <span role="button" tabIndex={0} aria-label={ex.adjust.text} title={ex.adjust.text}
                onClick={(e) => { e.stopPropagation(); toast({ title: TITLE[ex.adjust.kind], description: ex.adjust.text }) }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); toast({ title: TITLE[ex.adjust.kind], description: ex.adjust.text }) } }}
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${TONE[ex.adjust.kind]}`}>
                {ex.adjust.kind === "less" ? <TrendingDown size={12} aria-hidden /> : ex.adjust.kind === "ahead" ? <FastForward size={11} aria-hidden /> : <TrendingUp size={12} aria-hidden />}
              </span>
            )}
          </span>
          {did && <span className="block truncate text-xs text-gray-500 dark:text-gray-400">Done: {did}</span>}
          </span>
          {preview ? <span className="shrink-0 text-xs font-semibold tabular-nums text-gray-500 dark:text-gray-400">{ex.sets} sets</span> : <>
          <span className={`flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums ${done >= ex.sets ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500 dark:text-gray-400"}`}>
            {done >= ex.sets && <Check size={14} aria-hidden />}
            <span aria-label={`${done} of ${ex.sets} sets`}>{done}/{ex.sets}</span>
          </span>
          <Plus size={18} aria-hidden className="shrink-0 text-blue-600 dark:text-blue-400" />
          </>}
        </button>
      </ListRow>
    )
  })
}
