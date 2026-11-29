import { Plus } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import PlanRows from "./PlanRows"
import { PART_LABEL } from "../utils/gymPlan"

/**
 * One body part from the week list: its planned exercises with + Set, for the day picked on the page,
 * and a way to add any other exercise for it.
 *   part: "chest" | null   exercises: that part's plan exercises   cards: the day's logged cards
 */
export default function PartSheet({ part, dayLabel, weekSets, exercises, cards, onQuickSet, onOpen, onAddOther, onClose }) {
  return (
    <Dialog open={Boolean(part)} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden grid-cols-[minmax(0,1fr)] gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">{part ? PART_LABEL[part] : ""} · {dayLabel}</DialogTitle>
          {weekSets && <p className="text-left text-xs text-gray-500 dark:text-gray-400">{weekSets}</p>}
        </DialogHeader>
        {exercises.length > 0
          ? <div className="rounded-2xl bg-white px-3 py-1 dark:bg-gray-800"><PlanRows exercises={exercises} cards={cards} onQuickSet={onQuickSet} onOpen={onOpen} /></div>
          : <p className="rounded-2xl bg-white p-3 text-sm text-gray-500 dark:bg-gray-800 dark:text-gray-400">Nothing planned for this body part.</p>}
        <button type="button" onClick={onAddOther}
          className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-orange-300 py-3 text-sm font-semibold text-orange-700 dark:border-orange-700 dark:text-orange-300">
          <Plus size={16} /> Add another {part ? PART_LABEL[part].toLowerCase() : ""} exercise
        </button>
      </DialogContent>
    </Dialog>
  )
}
